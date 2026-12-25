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
  MatchPromoDto,
  SetHeroRecommendationDto,
  UpdateActivityDto,
} from './dto/activity.dto';
import {
  buildPromoSnapshot,
  calculatePromoDiscount,
  defaultPromoConfig,
  matchAudienceRule,
  matchScheduleRule,
  MatchedPromoItem,
  parsePromoConfig,
  PromoClientStats,
  PromoMatchLineInput,
  sortMatchedPromos,
  summarizePromoConfigText,
  validatePromoConfig,
} from './promo-engine.util';

const HAND_PHOTOS_MARKER_RE = /\n?\[\[HAND_PHOTOS:(\[.*?\])\]\]/g;
const REJECT_REASON_MARKER_RE = /\n?\[\[REJECT_REASON:([\s\S]*?)\]\]/g;
const WECHAT_LINE_RE = /(?:^|\n)\s*微信号[:：]\s*([^\n\r]+)/;
const DEFAULT_REJECT_REASON = '本次名额已满，下次有机会再约哦';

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

function parseBookingNoteMeta(rawNote?: string | null): {
  note: string | null;
  clientWechat: string | null;
  handPhotoUrls: string[];
  rejectReason: string | null;
} {
  let text = String(rawNote || '');
  let handPhotoUrls: string[] = [];
  let rejectReason: string | null = null;

  text = text.replace(HAND_PHOTOS_MARKER_RE, (_full, arrJson) => {
    try {
      const parsed = JSON.parse(arrJson);
      if (Array.isArray(parsed)) {
        handPhotoUrls = parsed.map((u) => String(u || '').trim()).filter(Boolean).slice(0, 3);
      }
    } catch (_) {}
    return '';
  });

  text = text.replace(REJECT_REASON_MARKER_RE, (_full, encoded) => {
    const val = String(encoded || '').trim();
    if (val) {
      try {
        rejectReason = decodeURIComponent(val);
      } catch (_) {
        rejectReason = val;
      }
    }
    return '';
  });

  const cleanText = text.trim();
  const wechatMatch = cleanText.match(WECHAT_LINE_RE);
  const clientWechat = wechatMatch ? wechatMatch[1].trim() || null : null;

  return {
    note: cleanText || null,
    clientWechat,
    handPhotoUrls,
    rejectReason,
  };
}

function buildStoredBookingNote(params: {
  baseNote: string | null;
  handPhotoUrls?: string[];
  rejectReason?: string | null;
}): string | null {
  const parts: string[] = [];
  const base = String(params.baseNote || '').trim();
  if (base) parts.push(base);
  const reason = String(params.rejectReason || '').trim().slice(0, 120);
  if (reason) parts.push(`[[REJECT_REASON:${encodeURIComponent(reason)}]]`);
  const cleanUrls = (params.handPhotoUrls || [])
    .map((u) => String(u || '').trim())
    .filter(Boolean)
    .slice(0, 3);
  if (cleanUrls.length > 0) {
    parts.push(`[[HAND_PHOTOS:${JSON.stringify(cleanUrls)}]]`);
  }
  return parts.length > 0 ? parts.join('\n') : null;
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
      const promoConfigParsed =
        item.activityType === 'promo'
          ? parsePromoConfig(item.modelConfig)
          : defaultPromoConfig();
      const promoConfig =
        item.activityType === 'promo'
          ? JSON.stringify(promoConfigParsed)
          : '{}';
      const bookedCount = Array.isArray(item.bookings) ? item.bookings.length : 0;
      const remainingQuota = Math.max(0, modelConfigParsed.quota - bookedCount);
      const { bookings: _omit, ...rest } = item;
      return {
        ...rest,
        modelConfigParsed,
        promoConfig,
        promoConfigParsed,
        promoSummary: summarizePromoConfigText(promoConfigParsed),
        bookedCount,
        remainingQuota,
        isExpired,
        displayStatus,
      };
    });

    return { total, page, limit, list: formattedList };
  }

  private attachPromoFields<T extends { activityType?: string | null; modelConfig?: string | null }>(activity: T) {
    const promoConfigParsed =
      activity.activityType === 'promo'
        ? parsePromoConfig(activity.modelConfig)
        : defaultPromoConfig();
    return {
      ...activity,
      promoConfig:
        activity.activityType === 'promo'
          ? JSON.stringify(promoConfigParsed)
          : '{}',
      promoConfigParsed,
      promoSummary: summarizePromoConfigText(promoConfigParsed),
    };
  }

  async getActivity(technicianId: number, id: number) {
    const activity = await this.prisma.technicianActivity.findFirst({
      where: { id, technicianId },
    });
    if (!activity) throw new NotFoundException('活动不存在');
    return this.attachPromoFields(activity);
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
    let modelConfig = '{}';
    if (activityType === 'hand_model') {
      modelConfig = JSON.stringify(parseModelConfig(dto.modelConfig));
    } else if (dto.promoConfig !== undefined) {
      const parsedPromo = parsePromoConfig(dto.promoConfig);
      const err = validatePromoConfig(parsedPromo);
      if (err && !dto.isDraft) {
        throw new BadRequestException(err);
      }
      modelConfig = JSON.stringify(parsedPromo);
    }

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
      const dispatched = await this.dispatchActivity(activity.id);
      return dispatched ? this.attachPromoFields(dispatched) : this.attachPromoFields(activity);
    }

    return this.attachPromoFields(activity);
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
    const nextType =
      dto.activityType !== undefined
        ? dto.activityType === 'hand_model'
          ? 'hand_model'
          : 'promo'
        : activity.activityType;
    if (dto.activityType !== undefined) {
      data.activityType = nextType;
    }
    if (nextType === 'hand_model' && dto.modelConfig !== undefined) {
      data.modelConfig = JSON.stringify(parseModelConfig(dto.modelConfig));
    } else if (nextType === 'promo' && dto.promoConfig !== undefined) {
      const parsedPromo = parsePromoConfig(dto.promoConfig);
      const err = validatePromoConfig(parsedPromo);
      if (err && !dto.isDraft) {
        throw new BadRequestException(err);
      }
      data.modelConfig = JSON.stringify(parsedPromo);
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
      const dispatched = await this.dispatchActivity(updated.id);
      return dispatched ? this.attachPromoFields(dispatched) : this.attachPromoFields(updated);
    }

    return this.attachPromoFields(updated);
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
    const promoConfigParsed =
      activity.activityType === 'promo'
        ? parsePromoConfig(activity.modelConfig)
        : defaultPromoConfig();
    const remainingQuota = Math.max(0, modelConfigParsed.quota - bookedCount);

    return {
      ...activity,
      modelConfigParsed,
      promoConfig:
        activity.activityType === 'promo'
          ? JSON.stringify(promoConfigParsed)
          : '{}',
      promoConfigParsed,
      promoSummary: summarizePromoConfigText(promoConfigParsed),
      bookedCount,
      remainingQuota,
      contentBlocks: blocks,
    };
  }

  // ========================================================
  // 活动优惠匹配引擎 (Promo Matching)
  // ========================================================

  async matchPromosForTechnician(technicianId: number, dto: MatchPromoDto) {
    return this.evaluatePromos({
      technicianId,
      clientUserId: dto.clientUserId ? Number(dto.clientUserId) : null,
      customerId: dto.customerId ? Number(dto.customerId) : null,
      serviceDate: dto.serviceDate,
      startTime: dto.startTime,
      selectedServiceIds: dto.selectedServiceIds,
      items: dto.items,
      sourceWorkId: dto.sourceWorkId ? Number(dto.sourceWorkId) : null,
      sourceWorkPriceFen: dto.sourceWorkPriceFen != null ? Number(dto.sourceWorkPriceFen) : null,
      subtotalFen: dto.subtotalFen != null ? Number(dto.subtotalFen) : undefined,
      allowUnverifiedAudience: true,
    });
  }

  async matchPromosForClient(clientUserId: number | null, dto: MatchPromoDto) {
    const techId = Number(dto.techId || 0);
    if (!techId) {
      return { bestMatch: null, matched: [] };
    }
    return this.evaluatePromos({
      technicianId: techId,
      clientUserId,
      customerId: null,
      serviceDate: dto.serviceDate,
      startTime: dto.startTime,
      selectedServiceIds: dto.selectedServiceIds,
      items: dto.items,
      sourceWorkId: dto.sourceWorkId ? Number(dto.sourceWorkId) : null,
      sourceWorkPriceFen: dto.sourceWorkPriceFen != null ? Number(dto.sourceWorkPriceFen) : null,
      subtotalFen: dto.subtotalFen != null ? Number(dto.subtotalFen) : undefined,
      allowUnverifiedAudience: false,
    });
  }

  async resolvePromoForOrder(params: {
    technicianId: number;
    clientUserId: number;
    appliedActivityId: number;
    serviceDate: string;
    startTime: string;
    items: PromoMatchLineInput[];
    sourceWorkId?: number | null;
    sourceWorkPriceFen?: number | null;
    subtotalFen: number;
  }): Promise<MatchedPromoItem> {
    const result = await this.evaluatePromos({
      technicianId: params.technicianId,
      clientUserId: params.clientUserId,
      customerId: null,
      serviceDate: params.serviceDate,
      startTime: params.startTime,
      items: params.items,
      sourceWorkId: params.sourceWorkId ?? null,
      sourceWorkPriceFen: params.sourceWorkPriceFen ?? null,
      subtotalFen: params.subtotalFen,
      allowUnverifiedAudience: false,
      onlyActivityId: params.appliedActivityId,
    });
    const found = result.matched.find(
      (m) => m.activityId === params.appliedActivityId,
    );
    if (!found) {
      throw new BadRequestException('所选活动优惠已失效或不满足当前预约条件，请刷新后重试');
    }
    return found;
  }

  private async loadClientStats(
    technicianId: number,
    clientUserId: number | null,
    customerId: number | null,
  ): Promise<PromoClientStats | null> {
    let resolvedClientUserId = clientUserId;
    let customerRecord: { id: number; clientUserId: number | null; createdAt: Date } | null = null;

    if (!resolvedClientUserId && customerId) {
      customerRecord = await this.prisma.customer.findFirst({
        where: { id: customerId, technicianId },
        select: { id: true, clientUserId: true, createdAt: true },
      });
      resolvedClientUserId = customerRecord?.clientUserId ?? null;
    }

    if (!resolvedClientUserId && !customerRecord) {
      return null;
    }

    const orderWhere: any = { technicianId };
    if (resolvedClientUserId) {
      orderWhere.clientUserId = resolvedClientUserId;
    } else if (customerRecord) {
      orderWhere.customerId = customerRecord.id;
    }

    const [orders, binding] = await Promise.all([
      this.prisma.order.findMany({
        where: orderWhere,
        select: { status: true, finalPriceFen: true, quotePrice: true },
      }),
      resolvedClientUserId
        ? this.prisma.clientTechBinding.findFirst({
            where: { clientId: resolvedClientUserId, techId: technicianId },
            select: { createdAt: true },
          })
        : Promise.resolve(null),
    ]);

    let completedOrderCount = 0;
    let activeOrderCount = 0;
    let totalSpendFen = 0;
    const activeStatuses = new Set([
      'pending_quote',
      'pending_agree',
      'pending_confirm',
      'pending_client_confirm',
      'pending_home',
      'pending_shop',
      'in_progress',
    ]);

    for (const o of orders) {
      if (o.status === 'completed') {
        completedOrderCount += 1;
        const priceFen =
          o.finalPriceFen != null
            ? o.finalPriceFen
            : Math.round(Number(o.quotePrice || 0) * 100);
        totalSpendFen += Math.max(0, priceFen);
      } else if (activeStatuses.has(o.status)) {
        activeOrderCount += 1;
      }
    }

    const registeredAt = binding?.createdAt ?? customerRecord?.createdAt ?? null;
    return {
      completedOrderCount,
      activeOrderCount,
      totalSpendFen,
      registeredAt,
    };
  }

  private async countPromoUsage(
    technicianId: number,
    activityId: number,
    clientUserId: number | null,
  ): Promise<{ totalUsed: number; userUsed: number }> {
    const marker = `"appliedActivityId":${activityId}`;
    const orders = await this.prisma.order.findMany({
      where: {
        technicianId,
        status: { notIn: ['cancelled', 'expired'] },
        pricingDetails: { contains: marker },
      },
      select: { clientUserId: true },
    });
    const totalUsed = orders.length;
    const userUsed = clientUserId
      ? orders.filter((o) => o.clientUserId === clientUserId).length
      : 0;
    return { totalUsed, userUsed };
  }

  private async evaluatePromos(params: {
    technicianId: number;
    clientUserId: number | null;
    customerId: number | null;
    serviceDate?: string;
    startTime?: string;
    selectedServiceIds?: string[];
    items?: PromoMatchLineInput[];
    sourceWorkId?: number | null;
    sourceWorkPriceFen?: number | null;
    subtotalFen?: number;
    allowUnverifiedAudience: boolean;
    onlyActivityId?: number;
  }): Promise<{ bestMatch: MatchedPromoItem | null; matched: MatchedPromoItem[] }> {
    const now = new Date();
    const where: any = {
      technicianId: params.technicianId,
      activityType: 'promo',
      status: 'active',
      AND: [
        { OR: [{ startTime: null }, { startTime: { lte: now } }] },
        { OR: [{ endTime: null }, { endTime: { gte: now } }] },
      ],
    };
    if (params.onlyActivityId) {
      where.id = params.onlyActivityId;
    }

    const activities = await this.prisma.technicianActivity.findMany({
      where,
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
    });

    if (!activities.length) {
      return { bestMatch: null, matched: [] };
    }

    let resolvedItems: PromoMatchLineInput[] = Array.isArray(params.items)
      ? params.items.map((it) => ({
          servicePublicId: it.servicePublicId,
          name: it.name,
          unitPriceFen: Math.max(0, Math.round(Number(it.unitPriceFen || 0))),
          quantity: Math.max(1, Math.round(Number(it.quantity || 1))),
        }))
      : [];

    if (!resolvedItems.length && params.selectedServiceIds?.length) {
      const services = await this.prisma.service.findMany({
        where: {
          technicianId: params.technicianId,
          publicId: { in: params.selectedServiceIds },
          archivedAt: null,
        },
        select: { publicId: true, name: true, priceMinFen: true },
      });
      resolvedItems = services.map((s) => ({
        servicePublicId: s.publicId,
        name: s.name,
        unitPriceFen: Math.max(0, Number(s.priceMinFen || 0)),
        quantity: 1,
      }));
    }

    let sourceWorkPriceFen = params.sourceWorkPriceFen ?? null;
    if (params.sourceWorkId && (sourceWorkPriceFen == null || sourceWorkPriceFen <= 0)) {
      const work = await this.prisma.nailWork.findFirst({
        where: { id: params.sourceWorkId, techId: params.technicianId },
        select: { standardPriceFen: true },
      });
      if (work?.standardPriceFen) {
        sourceWorkPriceFen = work.standardPriceFen;
      }
    }

    const clientStats = await this.loadClientStats(
      params.technicianId,
      params.clientUserId,
      params.customerId,
    );

    const matched: MatchedPromoItem[] = [];

    for (const act of activities) {
      const cfg = parsePromoConfig(act.modelConfig);
      if (!cfg.enabled) continue;

      const sched = matchScheduleRule(cfg.scheduleRule, params.serviceDate, params.startTime);
      if (!sched.matched) continue;

      const aud = matchAudienceRule(cfg.audience, clientStats, {
        allowUnverified: params.allowUnverifiedAudience,
        now,
      });
      if (!aud.matched) continue;

      if (cfg.limits.totalQuota > 0 || (cfg.limits.perUserLimit > 0 && params.clientUserId)) {
        const usage = await this.countPromoUsage(
          params.technicianId,
          act.id,
          params.clientUserId,
        );
        if (cfg.limits.totalQuota > 0 && usage.totalUsed >= cfg.limits.totalQuota) {
          continue;
        }
        if (
          cfg.limits.perUserLimit > 0 &&
          params.clientUserId &&
          usage.userUsed >= cfg.limits.perUserLimit
        ) {
          continue;
        }
      }

      const calc = calculatePromoDiscount(
        { id: act.id, title: act.title, promoConfig: cfg },
        {
          items: resolvedItems,
          sourceWorkId: params.sourceWorkId ?? null,
          sourceWorkPriceFen,
          subtotalFen: params.subtotalFen,
        },
      );
      if (!calc || calc.discountFen <= 0) continue;

      matched.push({
        activityId: act.id,
        title: act.title,
        promoKind: cfg.promoKind,
        discountFen: calc.discountFen,
        originalAmountFen: calc.originalAmountFen,
        finalAmountFen: calc.finalAmountFen,
        formulaText: calc.formulaText,
        summary: calc.summary,
        audienceType: cfg.audience.type,
        unverifiedAudience: aud.unverified || false,
        snapshot: buildPromoSnapshot({
          activityId: act.id,
          title: act.title,
          promoKind: cfg.promoKind,
          formulaText: calc.formulaText,
          originalAmountFen: calc.originalAmountFen,
          discountAmountFen: calc.discountFen,
          finalAmountFen: calc.finalAmountFen,
          capturedAt: now,
        }),
      });
    }

    const sorted = sortMatchedPromos(matched);
    return {
      bestMatch: sorted[0] ?? null,
      matched: sorted,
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
    const rawWechat = dto.clientWechat ? String(dto.clientWechat).trim().slice(0, 40) : '';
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

      // 同一活动，一个手机号和一个微信号仅允许报名一次（含已婉拒记录，防止重复提交）
      const existingBookings = await tx.technicianActivityBooking.findMany({
        where: { activityId },
        select: { id: true, clientPhone: true, note: true, status: true },
      });
      const phoneDup = existingBookings.find(
        (b) => String(b.clientPhone || '').replace(/^DEMO_/i, '').replace(/\D/g, '') === clientPhone,
      );
      if (phoneDup) {
        throw new BadRequestException('该手机号已报名过本次活动，可在页面查看报名状态');
      }
      if (rawWechat) {
        const lowerWechat = rawWechat.toLowerCase();
        const wechatDup = existingBookings.find((b) => {
          const parsed = parseBookingNoteMeta(b.note);
          return parsed.clientWechat && parsed.clientWechat.toLowerCase() === lowerWechat;
        });
        if (wechatDup) {
          throw new BadRequestException('该微信号已报名过本次活动，可在页面查看报名状态');
        }
      }

      const cfg = parseModelConfig(activity.modelConfig);
      if (cfg.requireHandPhoto && handPhotoUrls.length === 0) {
        throw new BadRequestException('请上传至少一张手部照片');
      }
      const currentCount = existingBookings.filter(
        (b) => b.status === 'pending' || b.status === 'confirmed',
      ).length;
      if (currentCount >= cfg.quota) {
        throw new BadRequestException('手模名额已满');
      }

      const rawNote = dto.note ? String(dto.note).trim() : '';
      const wechatPrefix = rawWechat && !rawNote.includes(`微信号：${rawWechat}`)
        ? `微信号：${rawWechat}`
        : '';
      const baseNote = [wechatPrefix, rawNote].filter(Boolean).join('\n').slice(0, 200) || null;
      const storedNote = buildStoredBookingNote({ baseNote, handPhotoUrls });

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
          clientWechat: rawWechat || null,
          handPhotoUrls,
          rejectReason: null,
        },
        bookedCount,
        remainingQuota,
      };
    });
  }

  async getHandModelApplicationStatus(
    activityId: number,
    query: { phone?: string; wechat?: string },
  ) {
    const cleanPhone = String(query.phone || '').replace(/\D/g, '').slice(0, 20);
    const cleanWechat = String(query.wechat || '').trim().toLowerCase().slice(0, 40);
    if (!cleanPhone && !cleanWechat) {
      return { found: false };
    }

    const bookings = await this.prisma.technicianActivityBooking.findMany({
      where: { activityId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });

    const matched = bookings.find((b) => {
      const bPhone = String(b.clientPhone || '').replace(/^DEMO_/i, '').replace(/\D/g, '');
      if (cleanPhone && bPhone === cleanPhone) return true;
      if (cleanWechat) {
        const parsed = parseBookingNoteMeta(b.note);
        if (parsed.clientWechat && parsed.clientWechat.toLowerCase() === cleanWechat) {
          return true;
        }
      }
      return false;
    });

    if (!matched) {
      return { found: false };
    }

    const meta = parseBookingNoteMeta(matched.note);
    const statusLabel =
      matched.status === 'confirmed'
        ? '已入选'
        : matched.status === 'cancelled'
          ? '未入选'
          : '待确认';

    return {
      found: true,
      booking: {
        id: matched.id,
        clientName: matched.clientName,
        status: matched.status,
        statusLabel,
        preferredDate: matched.preferredDate,
        rejectReason:
          matched.status === 'cancelled'
            ? meta.rejectReason || DEFAULT_REJECT_REASON
            : null,
        createdAt: matched.createdAt,
      },
    };
  }

  async listActivityBookings(technicianId: number, activityId: number) {
    const activity = await this.getActivity(technicianId, activityId);
    const rawList = await this.prisma.technicianActivityBooking.findMany({
      where: { activityId: activity.id, technicianId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    const phones = Array.from(
      new Set(
        rawList
          .map((b) => String(b.clientPhone || '').replace(/^DEMO_/i, '').replace(/\D/g, ''))
          .filter(Boolean),
      ),
    );
    const matchedCustomers = phones.length
      ? await this.prisma.customer.findMany({
          where: { technicianId, phone: { in: phones }, archivedAt: null },
          select: { id: true, phone: true },
        })
      : [];
    const customerByPhone = new Map(
      matchedCustomers.map((c) => [String(c.phone || '').replace(/\D/g, ''), c.id]),
    );

    const list = rawList.map((b) => {
      const parsed = parseBookingNoteMeta(b.note);
      const cleanPhone = String(b.clientPhone || '').replace(/^DEMO_/i, '').replace(/\D/g, '');
      return {
        ...b,
        note: parsed.note,
        clientWechat: parsed.clientWechat,
        handPhotoUrls: parsed.handPhotoUrls,
        customerId: customerByPhone.get(cleanPhone) || null,
        rejectReason:
          b.status === 'cancelled'
            ? parsed.rejectReason || DEFAULT_REJECT_REASON
            : null,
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
    rejectReason?: string,
  ) {
    const activity = await this.getActivity(technicianId, activityId);
    const booking = await this.prisma.technicianActivityBooking.findFirst({
      where: { id: bookingId, activityId: activity.id, technicianId },
    });
    if (!booking) throw new NotFoundException('报名记录不存在');

    const meta = parseBookingNoteMeta(booking.note);
    const finalRejectReason =
      status === 'cancelled'
        ? String(rejectReason || '').trim().slice(0, 120) || DEFAULT_REJECT_REASON
        : null;
    const nextNote = buildStoredBookingNote({
      baseNote: meta.note,
      handPhotoUrls: meta.handPhotoUrls,
      rejectReason: finalRejectReason,
    });

    const updated = await this.prisma.technicianActivityBooking.update({
      where: { id: booking.id },
      data: { status, note: nextNote },
    });

    let customerId: number | null = null;
    let customerCreated = false;
    if (status === 'confirmed' && activity.activityType === 'hand_model') {
      const cleanPhone = String(booking.clientPhone || '')
        .replace(/^DEMO_/i, '')
        .replace(/\D/g, '');
      if (cleanPhone) {
        const existingCustomer = await this.prisma.customer.findFirst({
          where: { technicianId, phone: cleanPhone, archivedAt: null },
          select: { id: true },
        });
        if (existingCustomer) {
          customerId = existingCustomer.id;
        } else {
          const created = await this.prisma.customer.create({
            data: {
              technicianId,
              name: booking.clientName || '手模客户',
              phone: cleanPhone,
              sourceType: 'hand_model',
              sourceRef: `activity:${activity.id}`,
              notes: meta.note || null,
            },
            select: { id: true },
          });
          customerId = created.id;
          customerCreated = true;
        }
      }
    }

    return {
      ...updated,
      note: meta.note,
      clientWechat: meta.clientWechat,
      handPhotoUrls: meta.handPhotoUrls,
      rejectReason: finalRejectReason,
      customerId,
      customerCreated,
    };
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
