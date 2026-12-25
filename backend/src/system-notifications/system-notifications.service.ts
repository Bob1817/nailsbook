import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import {
  StorageService,
  type UploadFile,
} from '../common/storage/storage.service';
import {
  SaveSystemAnnouncementDto,
  UpdateOfficialContactDto,
} from './system-notifications.dto';

function cleanText(value?: string | null): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : null;
}

function buildSummary(summary: string | null, content: string): string {
  if (summary) return summary;
  const plain = content.replace(/\s+/g, ' ').trim();
  return plain.length > 90 ? `${plain.slice(0, 90)}...` : plain;
}

@Injectable()
export class SystemNotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async listAnnouncements() {
    return this.prisma.systemAnnouncement.findMany({
      orderBy: [{ createdAt: 'desc' }],
      take: 100,
    });
  }

  async getAnnouncement(id: number) {
    const item = await this.prisma.systemAnnouncement.findUnique({
      where: { id },
    });
    if (!item) {
      throw new NotFoundException('系统通知不存在');
    }
    return item;
  }

  async saveAnnouncement(
    dto: SaveSystemAnnouncementDto,
    adminUserId?: number,
    id?: number,
  ) {
    const title = String(dto.title || '').trim();
    const content = String(dto.content || '').trim();
    if (!title) throw new BadRequestException('通知标题不能为空');
    if (!content) throw new BadRequestException('通知内容不能为空');

    const data = {
      title,
      summary: cleanText(dto.summary),
      content,
      audience: dto.audience || 'all',
      deliveryMode: dto.deliveryMode || 'message',
      showOfficialContact: Boolean(dto.showOfficialContact),
      developerWechat: cleanText(dto.developerWechat),
      developerQrCodeUrl: cleanText(dto.developerQrCodeUrl),
      groupName: cleanText(dto.groupName),
      groupDesc: cleanText(dto.groupDesc),
      groupQrCodeUrl: cleanText(dto.groupQrCodeUrl),
    };

    let saved;
    if (id) {
      await this.getAnnouncement(id);
      saved = await this.prisma.systemAnnouncement.update({
        where: { id },
        data,
      });
    } else {
      saved = await this.prisma.systemAnnouncement.create({
        data: {
          ...data,
          status: 'draft',
          createdBy: adminUserId ?? null,
        },
      });
    }

    if (dto.publishNow) {
      return this.publishAnnouncement(saved.id);
    }

    if (saved.status === 'published') {
      return this.syncPublishedEvents(saved);
    }

    return saved;
  }

  async publishAnnouncement(id: number) {
    const existing = await this.getAnnouncement(id);
    const publishedAt = existing.publishedAt || new Date();
    const updated = await this.prisma.systemAnnouncement.update({
      where: { id },
      data: {
        status: 'published',
        publishedAt,
      },
    });
    return this.syncPublishedEvents(updated);
  }

  private async syncPublishedEvents(announcement: {
    id: number;
    title: string;
    summary: string | null;
    content: string;
    audience: string;
    deliveryMode: string;
    showOfficialContact: boolean;
    developerWechat: string | null;
    developerQrCodeUrl: string | null;
    groupName: string | null;
    groupDesc: string | null;
    groupQrCodeUrl: string | null;
  }) {
    const hasOfficialContact = Boolean(
      announcement.showOfficialContact &&
        (announcement.developerWechat ||
          announcement.developerQrCodeUrl ||
          announcement.groupName ||
          announcement.groupQrCodeUrl),
    );

    const payloadSnapshot = JSON.stringify({
      announcementId: announcement.id,
      title: announcement.title,
      summary: buildSummary(announcement.summary, announcement.content),
      content: announcement.content,
      deliveryMode: announcement.deliveryMode === 'popup' ? 'popup' : 'message',
      categoryLabel: '系统通知',
      badgeText: announcement.deliveryMode === 'popup' ? '重要通知' : '系统通知',
      showOfficialContact: hasOfficialContact,
      developerWechat: hasOfficialContact ? announcement.developerWechat : null,
      developerQrCodeUrl: hasOfficialContact
        ? announcement.developerQrCodeUrl
        : null,
      groupName: hasOfficialContact ? announcement.groupName : null,
      groupDesc: hasOfficialContact ? announcement.groupDesc : null,
      groupQrCodeUrl: hasOfficialContact ? announcement.groupQrCodeUrl : null,
    });

    const recipients: Array<{ role: 'client' | 'technician'; id: number }> = [];

    if (announcement.audience === 'all' || announcement.audience === 'client') {
      const clients = await this.prisma.clientUser.findMany({
        where: { isDemo: false },
        select: { id: true },
      });
      for (const client of clients) {
        recipients.push({ role: 'client', id: client.id });
      }
    }

    if (
      announcement.audience === 'all' ||
      announcement.audience === 'technician'
    ) {
      const technicians = await this.prisma.technician.findMany({
        where: { isDemo: false },
        select: { id: true },
      });
      for (const tech of technicians) {
        recipients.push({ role: 'technician', id: tech.id });
      }
    }

    const now = new Date();
    let dispatchedCount = 0;
    for (const recipient of recipients) {
      const eventKey = `system_notice:${announcement.id}:${recipient.role}:${recipient.id}`;
      await this.prisma.notificationEvent.upsert({
        where: { eventKey },
        create: {
          eventKey,
          eventType: 'system_notice',
          recipientRole: recipient.role,
          recipientId: recipient.id,
          priority: announcement.deliveryMode === 'popup' ? 'high' : 'normal',
          status: 'pending',
          availableAt: now,
          payloadSnapshot,
        },
        update: {
          priority: announcement.deliveryMode === 'popup' ? 'high' : 'normal',
          payloadSnapshot,
        },
      });
      dispatchedCount += 1;
    }

    return this.prisma.systemAnnouncement.update({
      where: { id: announcement.id },
      data: { dispatchedCount },
    });
  }

  async revokeAnnouncement(id: number) {
    await this.getAnnouncement(id);
    await this.prisma.notificationEvent.updateMany({
      where: {
        eventType: 'system_notice',
        eventKey: { startsWith: `system_notice:${id}:` },
        status: 'pending',
      },
      data: {
        status: 'resolved',
        resolvedAt: new Date(),
      },
    });
    return this.prisma.systemAnnouncement.update({
      where: { id },
      data: { status: 'revoked' },
    });
  }

  async deleteAnnouncement(id: number) {
    await this.getAnnouncement(id);
    await this.prisma.notificationEvent.deleteMany({
      where: {
        eventType: 'system_notice',
        eventKey: { startsWith: `system_notice:${id}:` },
      },
    });
    await this.prisma.systemAnnouncement.delete({ where: { id } });
    return { deleted: true, id };
  }

  async getOfficialContact() {
    const config = await this.prisma.officialContactConfig.findUnique({
      where: { id: 1 },
    });
    if (!config) {
      return {
        id: 1,
        title: '官方联系',
        subtitle: '关注公众号、添加开发者微信或加入官方交流群',
        officialAccountName: '',
        officialAccountId: '',
        officialAccountDesc: '',
        officialAccountQrUrl: '',
        developerLabel: '官方开发者微信',
        developerWechat: '',
        developerDesc: '',
        developerQrUrl: '',
        groupName: 'OnlyNail 官方交流群',
        groupDesc: '',
        groupQrUrl: '',
        serviceHours: '每日 10:00 - 22:00',
        updatedAt: null,
      };
    }
    return {
      ...config,
      subtitle: config.subtitle || '',
      officialAccountName: config.officialAccountName || '',
      officialAccountId: config.officialAccountId || '',
      officialAccountDesc: config.officialAccountDesc || '',
      officialAccountQrUrl: config.officialAccountQrUrl || '',
      developerLabel: config.developerLabel || '官方开发者微信',
      developerWechat: config.developerWechat || '',
      developerDesc: config.developerDesc || '',
      developerQrUrl: config.developerQrUrl || '',
      groupName: config.groupName || '',
      groupDesc: config.groupDesc || '',
      groupQrUrl: config.groupQrUrl || '',
      serviceHours: config.serviceHours || '',
    };
  }

  async updateOfficialContact(
    dto: UpdateOfficialContactDto,
    adminUserId?: number,
  ) {
    const data = {
      title: cleanText(dto.title) || '官方联系',
      subtitle: cleanText(dto.subtitle),
      officialAccountName: cleanText(dto.officialAccountName),
      officialAccountId: cleanText(dto.officialAccountId),
      officialAccountDesc: cleanText(dto.officialAccountDesc),
      officialAccountQrUrl: cleanText(dto.officialAccountQrUrl),
      developerLabel: cleanText(dto.developerLabel),
      developerWechat: cleanText(dto.developerWechat),
      developerDesc: cleanText(dto.developerDesc),
      developerQrUrl: cleanText(dto.developerQrUrl),
      groupName: cleanText(dto.groupName),
      groupDesc: cleanText(dto.groupDesc),
      groupQrUrl: cleanText(dto.groupQrUrl),
      serviceHours: cleanText(dto.serviceHours),
      updatedBy: adminUserId ?? null,
    };

    const saved = await this.prisma.officialContactConfig.upsert({
      where: { id: 1 },
      create: { id: 1, ...data },
      update: data,
    });
    return saved;
  }

  async uploadAdminImage(file: UploadFile) {
    const result = await this.storage.uploadImage(file, {
      prefix: 'official',
    });
    return {
      url: result.url,
      highUrl: result.highUrl,
      mediumUrl: result.mediumUrl,
      thumbnailUrl: result.thumbnailUrl,
    };
  }
}
