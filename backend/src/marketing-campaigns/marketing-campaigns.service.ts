import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { ChatGateway } from '../chat/chat.gateway';
import { CreateNoticeDto, UpdateNoticeDto } from './dto/notice.dto';
import {
  ApplyHandModelDto,
  CreateActivityDto,
  SetHeroRecommendationDto,
  UpdateActivityDto,
} from './dto/activity.dto';

const HAND_PHOTOS_MARKER_RE = /\n?\[\[HAND_PHOTOS:(\[.*?\])\]\]\s*$/;

function parseModelConfig(raw?: string | null) {
  try {
    const parsed = JSON.parse(raw || '{}');
    if (parsed && typeof parsed === 'object') {
      return {
        feeType: parsed.feeType === 'material' ? 'material' : 'free',
        materialFee: Math.max(0, Number(parsed.materialFee) || 0),
        quota: Math.max(1, Math.min(50, Math.round(Number(parsed.quota) || 5))),
        durationMinutes: Math.max(30, Math.min(360, Math.round(Number(parsed.durationMinutes) || 120))),
        requirements: String(parsed.requirements || '').trim().slice(0, 200),
        requireHandPhoto: parsed.requireHandPhoto !== undefined ? Boolean(parsed.requireHandPhoto) : true,
      };
    }
  } catch (_) {}
  return {
    feeType: 'free',
    materialFee: 0,
    quota: 5,
    durationMinutes: 120,
    requirements: '',
    requireHandPhoto: true,
  };
}

function extractHandPhotosFromNote(rawNote?: string | null): { note: string | null; handPhotoUrls: string[] } {
  const text = String(rawNote || '');
  const match = text.match(HAND_PHOTOS_MARKER_RE);
  if (!match) {
    return { note: text.trim() || null, handPhotoUrls: [] };
  }
  let handPhotoUrls: string[] = [];
  try {
    const parsed = JSON.parse(match[1]);
    if (Array.isArray(parsed)) {
      handPhotoUrls = parsed.map((u) => String(u || '').trim()).filter(Boolean).slice(0, 3);
    }
  } catch (_) {}
  const cleanNote = text.replace(HAND_PHOTOS_MARKER_RE, '').trim() || null;
  return { note: cleanNote, handPhotoUrls };
}

function attachHandPhotosToNote(baseNote: string | null, urls: string[]): string | null {
  const cleanUrls = (urls || []).map((u) => String(u || '').trim()).filter(Boolean).slice(0, 3);
  if (cleanUrls.length === 0) return baseNote;
  const marker = `[[HAND_PHOTOS:${JSON.stringify(cleanUrls)}]]`;
  return baseNote ? `${baseNote}\n${marker}` : marker;
}

@Injectable()
export class MarketingCampaignsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly chatGateway?: ChatGateway,
  ) {}

  // ========================================================
  // 通知 (Notices)
  // ========================================================

  async getNoticeCoverageCount(technicianId: number) {
    const count = await this.prisma.clientTechBinding.count({
      where: { techId: technicianId, status: 'active' },
    });
    return { coveredCount: count };
  }

  async listNotices(
    technicianId: number,
    query: { status?: string; page?: number; limit?: number },
  ) {
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.max(1, Math.min(50, Number(query.limit || 20)));
    const skip = (page - 1) * limit;

    const where: any = { technicianId };
    if (query.status && query.status !== 'all') {
      where.status = query.status;
    }

    const [total, list] = await Promise.all([
      this.prisma.technicianNotice.count({ where }),
      this.prisma.technicianNotice.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take: limit,
      }),
    ]);

    return { total, page, limit, list };
  }

  async getNotice(technicianId: number, id: number) {
    const notice = await this.prisma.technicianNotice.findFirst({
      where: { id, technicianId },
    });
    if (!notice) throw new NotFoundException('通知不存在');
    return notice;
  }

  async createNotice(technicianId: number, dto: CreateNoticeDto) {
    const title = dto.title.trim();
    const content = dto.content.trim();
    if (!title) throw new BadRequestException('通知标题不能为空');
    if (!content) throw new BadRequestException('通知内容不能为空');

    let status = 'draft';
    let scheduledAt: Date | null = null;

    if (dto.isDraft) {
      status = 'draft';
    } else if (dto.isScheduled && dto.scheduledAt) {
      const scheduledDate = new Date(dto.scheduledAt);
      if (isNaN(scheduledDate.getTime()) || scheduledDate.getTime() <= Date.now()) {
        throw new BadRequestException('定时发布时间必须大于当前时间');
      }
      status = 'scheduled';
      scheduledAt = scheduledDate;
    } else {
      status = 'published';
    }

    const countRes = await this.getNoticeCoverageCount(technicianId);

    const notice = await this.prisma.technicianNotice.create({
      data: {
        technicianId,
        title,
        content,
        status: status === 'published' ? 'draft' : status, // 如果是发布，在后续分发后再切为 published
        scheduledAt,
        coveredCount: countRes.coveredCount,
      },
    });

    if (status === 'published') {
      return this.dispatchNotice(notice.id);
    }

    return notice;
  }

  async updateNotice(technicianId: number, id: number, dto: UpdateNoticeDto) {
    const notice = await this.getNotice(technicianId, id);
    if (notice.status === 'published') {
      throw new BadRequestException('已发布的通知无法修改');
    }

    const data: any = {};
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.content !== undefined) data.content = dto.content.trim();

    let shouldPublishNow = false;

    if (dto.isDraft) {
      data.status = 'draft';
      data.scheduledAt = null;
    } else if (dto.isScheduled && dto.scheduledAt) {
      const scheduledDate = new Date(dto.scheduledAt);
      if (isNaN(scheduledDate.getTime()) || scheduledDate.getTime() <= Date.now()) {
        throw new BadRequestException('定时发布时间必须大于当前时间');
      }
      data.status = 'scheduled';
      data.scheduledAt = scheduledDate;
    } else if (dto.isDraft === false && !dto.isScheduled) {
      shouldPublishNow = true;
    }

    const updated = await this.prisma.technicianNotice.update({
      where: { id },
      data,
    });

    if (shouldPublishNow) {
      return this.dispatchNotice(updated.id);
    }

    return updated;
  }

  async deleteNotice(technicianId: number, id: number) {
    const notice = await this.getNotice(technicianId, id);
    await this.prisma.technicianNotice.delete({ where: { id: notice.id } });
    return { success: true };
  }

  async dispatchNotice(noticeId: number) {
    const notice = await this.prisma.technicianNotice.findUnique({
      where: { id: noticeId },
      include: {
        technician: { select: { id: true, name: true, avatarUrl: true } },
      },
    });
    if (!notice) return null;

    const bindings = await this.prisma.clientTechBinding.findMany({
      where: { techId: notice.technicianId, status: 'active' },
      select: { clientId: true },
    });

    const now = new Date();

    for (const b of bindings) {
      try {
        let conversation = await this.prisma.conversation.findUnique({
          where: {
            clientId_techId: {
              clientId: b.clientId,
              techId: notice.technicianId,
            },
          },
        });

        if (!conversation) {
          conversation = await this.prisma.conversation.create({
            data: {
              clientId: b.clientId,
              techId: notice.technicianId,
              lastMessage: notice.title,
              lastMessageAt: now,
            },
          });
        } else {
          await this.prisma.conversation.update({
            where: { id: conversation.id },
            data: {
              lastMessage: notice.title,
              lastMessageAt: now,
            },
          });
        }

        const msg = await this.prisma.message.create({
          data: {
            conversationId: conversation.id,
            senderType: 'technician',
            senderId: notice.technicianId,
            receiverType: 'client',
            receiverId: b.clientId,
            messageType: 'notice',
            content: notice.title,
            relatedType: 'notice',
            relatedId: notice.id,
            isRead: false,
          },
        });

        this.chatGateway?.broadcastMessage?.(msg as any, conversation as any);
      } catch (err) {
        // 隔离单个客户投递异常，确保批量投递整体完成
      }
    }

    return this.prisma.technicianNotice.update({
      where: { id: notice.id },
      data: {
        status: 'published',
        publishedAt: now,
        coveredCount: bindings.length,
      },
    });
  }

  // ========================================================
  // 活动 (Activities)
  // ========================================================

  async listActivities(
    technicianId: number,
    query: { status?: string; page?: number; limit?: number },
  ) {
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.max(1, Math.min(50, Number(query.limit || 20)));
    const skip = (page - 1) * limit;

    const where: any = { technicianId };
    const now = new Date();

    if (query.status && query.status !== 'all') {
      if (query.status === 'active') {
        // 进行中：active 且未过期
        where.status = 'active';
        where.OR = [{ endTime: null }, { endTime: { gte: now } }];
      } else if (query.status === 'ended') {
        // 已结束：明确 ended 或 active 但已过 endTime
        where.OR = [
          { status: 'ended' },
          { status: 'active', endTime: { lt: now } },
        ];
      } else {
        where.status = query.status;
      }
    }

    const [total, list] = await Promise.all([
      this.prisma.technicianActivity.count({ where }),
      this.prisma.technicianActivity.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take: limit,
        include: {
          bookings: {
            where: { status: { in: ['pending', 'confirmed'] } },
            select: { id: true },
          },
        },
      }),
    ]);

    const formattedList = list.map((item: any) => {
      const isExpired =
        item.endTime !== null && new Date(item.endTime).getTime() < now.getTime();
      let displayStatus = item.status;
      if (item.status === 'active' && isExpired) {
        displayStatus = 'ended';
      }
      const modelConfigParsed = parseModelConfig(item.modelConfig);
      const bookedCount = Array.isArray(item.bookings) ? item.bookings.length : 0;
      const remainingQuota = Math.max(0, modelConfigParsed.quota - bookedCount);
      const { bookings: _omit, ...rest } = item;
      return {
        ...rest,
        modelConfigParsed,
        bookedCount,
        remainingQuota,
        isExpired,
        displayStatus,
      };
    });

    return { total, page, limit, list: formattedList };
  }

  async getActivity(technicianId: number, id: number) {
    const activity = await this.prisma.technicianActivity.findFirst({
      where: { id, technicianId },
    });
    if (!activity) throw new NotFoundException('活动不存在');
    return activity;
  }

  async createActivity(technicianId: number, dto: CreateActivityDto) {
    const title = dto.title.trim();
    if (!title) throw new BadRequestException('活动标题不能为空');
    if (!dto.coverUrl) throw new BadRequestException('活动封面主图不能为空');

    let status = 'draft';
    let scheduledAt: Date | null = null;
    const startTime = dto.startTime ? new Date(dto.startTime) : null;
    const endTime = dto.endTime ? new Date(dto.endTime) : null;

    if (startTime && endTime && startTime.getTime() > endTime.getTime()) {
      throw new BadRequestException('活动开始时间不能晚于结束时间');
    }

    if (dto.isDraft) {
      status = 'draft';
    } else if (dto.isScheduled && dto.scheduledAt) {
      const scheduledDate = new Date(dto.scheduledAt);
      if (isNaN(scheduledDate.getTime()) || scheduledDate.getTime() <= Date.now()) {
        throw new BadRequestException('定时发布时间必须大于当前时间');
      }
      status = 'scheduled';
      scheduledAt = scheduledDate;
    } else {
      status = 'active';
    }

    const activityType = dto.activityType === 'hand_model' ? 'hand_model' : 'promo';
    const modelConfig = activityType === 'hand_model'
      ? JSON.stringify(parseModelConfig(dto.modelConfig))
      : '{}';

    const activity = await this.prisma.technicianActivity.create({
      data: {
        technicianId,
        title,
        coverUrl: dto.coverUrl,
        activityType,
        modelConfig,
        recommendToHero: dto.recommendToHero !== false,
        contentBlocks: dto.contentBlocks || '[]',
        status: status === 'active' ? 'draft' : status,
        startTime,
        endTime,
        scheduledAt,
      },
    });

    if (status === 'active') {
      return this.dispatchActivity(activity.id);
    }

    return activity;
  }

  async updateActivity(
    technicianId: number,
    id: number,
    dto: UpdateActivityDto,
  ) {
    const activity = await this.getActivity(technicianId, id);

    const data: any = {};
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.coverUrl !== undefined) data.coverUrl = dto.coverUrl;
    if (dto.activityType !== undefined) {
      data.activityType = dto.activityType === 'hand_model' ? 'hand_model' : 'promo';
    }
    if (dto.modelConfig !== undefined) {
      data.modelConfig = JSON.stringify(parseModelConfig(dto.modelConfig));
    }
    if (dto.recommendToHero !== undefined)
      data.recommendToHero = dto.recommendToHero;
    if (dto.contentBlocks !== undefined)
      data.contentBlocks = dto.contentBlocks;
    if (dto.startTime !== undefined)
      data.startTime = dto.startTime ? new Date(dto.startTime) : null;
    if (dto.endTime !== undefined)
      data.endTime = dto.endTime ? new Date(dto.endTime) : null;

    let shouldPublishNow = false;

    if (dto.isDraft) {
      data.status = 'draft';
      data.scheduledAt = null;
    } else if (dto.isScheduled && dto.scheduledAt) {
      const scheduledDate = new Date(dto.scheduledAt);
      if (isNaN(scheduledDate.getTime()) || scheduledDate.getTime() <= Date.now()) {
        throw new BadRequestException('定时发布时间必须大于当前时间');
      }
      data.status = 'scheduled';
      data.scheduledAt = scheduledDate;
    } else if (dto.isDraft === false && !dto.isScheduled && activity.status !== 'active') {
      shouldPublishNow = true;
    }

    const updated = await this.prisma.technicianActivity.update({
      where: { id },
      data,
    });

    if (shouldPublishNow) {
      return this.dispatchActivity(updated.id);
    }

    return updated;
  }

  async setHeroRecommendation(
    technicianId: number,
    id: number,
    dto: SetHeroRecommendationDto,
  ) {
    const activity = await this.getActivity(technicianId, id);
    return this.prisma.technicianActivity.update({
      where: { id: activity.id },
      data: { recommendToHero: dto.recommendToHero },
    });
  }

  async copyActivity(technicianId: number, id: number) {
    const source = await this.getActivity(technicianId, id);
    const newTitle = `${source.title} (副本)`.slice(0, 40);

    return this.prisma.technicianActivity.create({
      data: {
        technicianId,
        title: newTitle,
        coverUrl: source.coverUrl,
        activityType: source.activityType,
        modelConfig: source.modelConfig,
        recommendToHero: source.recommendToHero,
        contentBlocks: source.contentBlocks,
        status: 'draft',
        startTime: null,
        endTime: null,
      },
    });
  }

  async deleteActivity(technicianId: number, id: number, force = false) {
    const activity = await this.getActivity(technicianId, id);
    if (force || activity.status === 'draft') {
      await this.prisma.technicianActivity.delete({ where: { id: activity.id } });
      return { success: true, deleted: true };
    }
    await this.prisma.technicianActivity.update({
      where: { id: activity.id },
      data: { status: 'offline', recommendToHero: false },
    });
    return { success: true, offline: true };
  }

  async dispatchActivity(activityId: number) {
    const activity = await this.prisma.technicianActivity.findUnique({
      where: { id: activityId },
      include: {
        technician: { select: { id: true, name: true, avatarUrl: true } },
      },
    });
    if (!activity) return null;

    const bindings = await this.prisma.clientTechBinding.findMany({
      where: { techId: activity.technicianId, status: 'active' },
      select: { clientId: true },
    });

    const now = new Date();

    for (const b of bindings) {
      try {
        let conversation = await this.prisma.conversation.findUnique({
          where: {
            clientId_techId: {
              clientId: b.clientId,
              techId: activity.technicianId,
            },
          },
        });

        if (!conversation) {
          conversation = await this.prisma.conversation.create({
            data: {
              clientId: b.clientId,
              techId: activity.technicianId,
              lastMessage: `[活动] ${activity.title}`,
              lastMessageAt: now,
            },
          });
        } else {
          await this.prisma.conversation.update({
            where: { id: conversation.id },
            data: {
              lastMessage: `[活动] ${activity.title}`,
              lastMessageAt: now,
            },
          });
        }

        const msg = await this.prisma.message.create({
          data: {
            conversationId: conversation.id,
            senderType: 'technician',
            senderId: activity.technicianId,
            receiverType: 'client',
            receiverId: b.clientId,
            messageType: 'activity',
            content: activity.title,
            imageUrl: activity.coverUrl,
            relatedType: 'activity',
            relatedId: activity.id,
            isRead: false,
          },
        });

        this.chatGateway?.broadcastMessage?.(msg as any, conversation as any);
      } catch (err) {
        // 隔离单个客户消息异常
      }
    }

    return this.prisma.technicianActivity.update({
      where: { id: activity.id },
      data: {
        status: 'active',
        publishedAt: now,
      },
    });
  }

  // ========================================================
  // 客户端活动详情与推荐 (Client-Facing)
  // ========================================================

  async getClientActivity(id: number) {
    const activity = await this.prisma.technicianActivity.findUnique({
      where: { id },
      include: {
        technician: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
            phone: true,
            invitationCode: true,
            city: true,
            shopAddresses: true,
            brandProfile: { select: { experienceYears: true } },
          },
        },
      },
    });

    if (!activity || ['draft', 'offline'].includes(activity.status)) {
      throw new NotFoundException('活动不存在或已下线');
    }

    // 递增浏览量
    await this.prisma.technicianActivity.update({
      where: { id },
      data: { viewCount: { increment: 1 } },
    });

    let blocks = [];
    try {
      blocks = JSON.parse(activity.contentBlocks || '[]');
    } catch (_) {}

    const bookedCount = activity.activityType === 'hand_model'
      ? await this.prisma.technicianActivityBooking.count({
          where: { activityId: id, status: { in: ['pending', 'confirmed'] } },
        })
      : 0;
    const modelConfigParsed = parseModelConfig(activity.modelConfig);
    const remainingQuota = Math.max(0, modelConfigParsed.quota - bookedCount);

    return {
      ...activity,
      modelConfigParsed,
      bookedCount,
      remainingQuota,
      contentBlocks: blocks,
    };
  }

  async assertActiveHandModelActivity(activityId: number) {
    const activity = await this.prisma.technicianActivity.findUnique({
      where: { id: activityId },
    });
    if (!activity || activity.status !== 'active') {
      throw new NotFoundException('活动不存在或已结束');
    }
    if (activity.activityType !== 'hand_model') {
      throw new BadRequestException('该活动不支持手模照片上传');
    }
    if (activity.endTime && new Date(activity.endTime).getTime() < Date.now()) {
      throw new BadRequestException('该手模招募活动已截止');
    }
    return activity;
  }

  async applyHandModel(activityId: number, dto: ApplyHandModelDto) {
    const clientName = String(dto.clientName || '').trim();
    const clientPhone = String(dto.clientPhone || '').replace(/\D/g, '').slice(0, 20);
    if (!clientName) throw new BadRequestException('请输入称呼或姓名');
    if (!/^1[3-9]\d{9}$/.test(clientPhone)) {
      throw new BadRequestException('请输入正确的 11 位手机号码');
    }
    const handPhotoUrls = Array.isArray(dto.handPhotoUrls)
      ? dto.handPhotoUrls.map((u) => String(u || '').trim()).filter(Boolean).slice(0, 3)
      : [];

    return this.prisma.$transaction(async (tx) => {
      const activity = await tx.technicianActivity.findUnique({
        where: { id: activityId },
      });
      if (!activity || activity.status !== 'active') {
        throw new NotFoundException('活动不存在或已结束');
      }
      if (activity.activityType !== 'hand_model') {
        throw new BadRequestException('该活动不支持手模报名');
      }
      if (activity.endTime && new Date(activity.endTime).getTime() < Date.now()) {
        throw new BadRequestException('该手模招募活动已截止');
      }

      const duplicate = await tx.technicianActivityBooking.findFirst({
        where: {
          activityId,
          clientPhone,
          status: { in: ['pending', 'confirmed'] },
        },
      });
      if (duplicate) {
        throw new BadRequestException('该手机号已报名此活动，请等待美甲师联系');
      }

      const cfg = parseModelConfig(activity.modelConfig);
      if (cfg.requireHandPhoto && handPhotoUrls.length === 0) {
        throw new BadRequestException('请上传至少一张手部照片');
      }
      const currentCount = await tx.technicianActivityBooking.count({
        where: { activityId, status: { in: ['pending', 'confirmed'] } },
      });
      if (currentCount >= cfg.quota) {
        throw new BadRequestException('手模名额已满');
      }

      const rawNote = dto.note ? String(dto.note).trim() : '';
      const rawWechat = dto.clientWechat ? String(dto.clientWechat).trim().slice(0, 40) : '';
      const wechatPrefix = rawWechat && !rawNote.includes(`微信号：${rawWechat}`)
        ? `微信号：${rawWechat}`
        : '';
      const baseNote = [wechatPrefix, rawNote].filter(Boolean).join('\n').slice(0, 200) || null;
      const storedNote = attachHandPhotosToNote(baseNote, handPhotoUrls);

      const booking = await tx.technicianActivityBooking.create({
        data: {
          activityId,
          technicianId: activity.technicianId,
          clientName,
          clientPhone,
          preferredDate: dto.preferredDate ? String(dto.preferredDate).trim().slice(0, 30) : null,
          note: storedNote,
          status: 'pending',
        },
      });

      const bookedCount = currentCount + 1;
      const remainingQuota = Math.max(0, cfg.quota - bookedCount);
      return {
        booking: {
          ...booking,
          note: baseNote,
          handPhotoUrls,
        },
        bookedCount,
        remainingQuota,
      };
    });
  }

  async listActivityBookings(technicianId: number, activityId: number) {
    const activity = await this.getActivity(technicianId, activityId);
    const rawList = await this.prisma.technicianActivityBooking.findMany({
      where: { activityId: activity.id, technicianId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    const list = rawList.map((b) => {
      const parsed = extractHandPhotosFromNote(b.note);
      return {
        ...b,
        note: parsed.note,
        handPhotoUrls: parsed.handPhotoUrls,
      };
    });
    const modelConfigParsed = parseModelConfig(activity.modelConfig);
    const bookedCount = list.filter((b) => b.status === 'pending' || b.status === 'confirmed').length;
    return {
      activityId: activity.id,
      title: activity.title,
      quota: modelConfigParsed.quota,
      bookedCount,
      remainingQuota: Math.max(0, modelConfigParsed.quota - bookedCount),
      list,
    };
  }

  async updateActivityBookingStatus(
    technicianId: number,
    activityId: number,
    bookingId: number,
    status: string,
  ) {
    const activity = await this.getActivity(technicianId, activityId);
    const booking = await this.prisma.technicianActivityBooking.findFirst({
      where: { id: bookingId, activityId: activity.id, technicianId },
    });
    if (!booking) throw new NotFoundException('报名记录不存在');
    return this.prisma.technicianActivityBooking.update({
      where: { id: booking.id },
      data: { status },
    });
  }

  async getHeroActivitiesForTechnicians(techIds: number[]) {
    if (!techIds.length) return [];
    const now = new Date();

    const activities = await this.prisma.technicianActivity.findMany({
      where: {
        technicianId: { in: techIds },
        status: 'active',
        recommendToHero: true,
        OR: [{ endTime: null }, { endTime: { gte: now } }],
      },
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      take: 3,
      include: {
        technician: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
            invitationCode: true,
            shopAddresses: true,
          },
        },
      },
    });

    return activities;
  }

  // ========================================================
  // 定时调度处理 (Scheduled Campaigns & Expired Activities)
  // ========================================================

  async handleScheduledAndExpiredJobs() {
    const now = new Date();

    // 1. 扫描到达时间的定时通知
    const dueNotices = await this.prisma.technicianNotice.findMany({
      where: {
        status: 'scheduled',
        scheduledAt: { lte: now },
      },
      take: 20,
    });
    for (const notice of dueNotices) {
      await this.dispatchNotice(notice.id);
    }

    // 2. 扫描到达时间的定时活动
    const dueActivities = await this.prisma.technicianActivity.findMany({
      where: {
        status: 'scheduled',
        scheduledAt: { lte: now },
      },
      take: 20,
    });
    for (const activity of dueActivities) {
      await this.dispatchActivity(activity.id);
    }

    // 3. 扫描已过有效期的活动：将 recommendToHero 置为 false，状态置为 ended
    const expiredActivities = await this.prisma.technicianActivity.findMany({
      where: {
        status: 'active',
        endTime: { lt: now },
      },
      take: 50,
    });
    for (const activity of expiredActivities) {
      await this.prisma.technicianActivity.update({
        where: { id: activity.id },
        data: { status: 'ended', recommendToHero: false },
      });
    }

    return {
      dispatchedNotices: dueNotices.length,
      dispatchedActivities: dueActivities.length,
      expiredActivities: expiredActivities.length,
    };
  }
}
