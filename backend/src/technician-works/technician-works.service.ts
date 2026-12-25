import { SURCHARGE_CATEGORIES } from '../orders/booking-proposal';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { CreateWorkDto, UpdateWorkDto } from './dto/create-work.dto';
import { UpdateWorkAccessDto } from './dto/work-access.dto';
import { SaveHeroRecommendationsDto } from './dto/hero-recommendations.dto';
import { SaveWorkPromotionDto } from './dto/work-promotion.dto';
import { BatchWorksDto } from './dto/batch-works.dto';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { StorageService } from '../common/storage/storage.service';
import { DingtalkAlertService } from '../notifications/dingtalk-alert.service';
import {
  buildServiceSnapshotLines,
  summarizeSnapshotLines,
} from '../orders/booking-pricing';

// Configurable base URL for uploads
const UPLOAD_BASE_URL = process.env.UPLOAD_BASE_URL || 'http://localhost:3000';

function mergeReusableList(existing?: string | null, incoming?: string | null) {
  const values: string[] = [];
  [existing, incoming].forEach((source) => {
    String(source || '').split(/[、,，;；\n]+/).forEach((item) => {
      const value = item.trim();
      if (value && !values.includes(value)) values.push(value);
    });
  });
  return values.length ? values.join('、') : null;
}

@Injectable()
export class TechnicianWorksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptions: SubscriptionsService,
    private readonly storage: StorageService,
    @Optional() private readonly dingtalkAlert?: DingtalkAlertService,
  ) {}

  async findAll(technicianId: number) {
    const works = await this.prisma.nailWork.findMany({
      where: { techId: technicianId },
      orderBy: [
        { isPinned: 'desc' },
        { isFeatured: 'desc' },
        { createdAt: 'desc' },
      ],
      include: {
        likes: true,
        favorites: true,
        comments: true,
        technician: {
          select: { id: true, name: true, avatarUrl: true, phone: true },
        },
        clientAccesses: {
          include: {
            customer: { select: { id: true, name: true, avatarUrl: true } },
            order: {
              select: {
                id: true,
                orderNo: true,
                startTime: true,
                serviceType: true,
              },
            },
          },
        },
        _count: { select: { shareEvents: true } },
        sourceOrders: {
          where: { status: 'completed' },
          select: { id: true, status: true },
        },
        sourceOrder: {
          select: { id: true, status: true },
        },
        serviceLines: { orderBy: { sortOrder: 'asc' } },
        promotion: true,
        preparation: true,
      },
    });

    return works.map((work) => this.mapWork(work, technicianId));
  }

  async findOne(technicianId: number, id: number) {
    const work = await this.prisma.nailWork.findFirst({
      where: { id, techId: technicianId },
      include: {
        likes: true,
        favorites: true,
        technician: {
          select: { id: true, name: true, avatarUrl: true, phone: true },
        },
        comments: {
          orderBy: { createdAt: 'desc' },
        },
        clientAccesses: {
          include: {
            customer: { select: { id: true, name: true, avatarUrl: true } },
            order: {
              select: {
                id: true,
                orderNo: true,
                startTime: true,
                serviceType: true,
              },
            },
          },
        },
        _count: { select: { shareEvents: true } },
        sourceOrders: {
          where: { status: 'completed' },
          select: { id: true, status: true },
        },
        serviceLines: { orderBy: { sortOrder: 'asc' } },
        promotion: true,
        preparation: true,
        sourceOrder: { select: { id: true, orderNo: true, status: true } },
      },
    });

    if (!work) {
      throw new NotFoundException('作品不存在');
    }

    const sourceRecordId = work.preparation?.sourceRecordId;
    const sourceRecord = sourceRecordId
      ? await this.prisma.serviceRecord.findFirst({
          where: { id: sourceRecordId, technicianId },
          select: {
            id: true,
            orderId: true,
            status: true,
            completedAt: true,
            order: { select: { orderNo: true } },
          },
        })
      : null;
    const sourceOrderId = sourceRecord?.orderId || work.sourceOrder?.id;
    const preparationRevisions = this.prisma.workPreparationRevision
      ? await this.prisma.workPreparationRevision.findMany({
          where: { workId: id, technicianId },
          orderBy: { version: 'desc' },
          take: 5,
        })
      : [];
    const mapped = this.mapWork(work, technicianId);
    return {
      ...mapped,
      preparationRevisions,
      sourceService: sourceOrderId
        ? {
            orderId: sourceOrderId,
            orderNo: sourceRecord?.order?.orderNo || work.sourceOrder?.orderNo || '',
            recordId: sourceRecord?.id || null,
            recordStatus: sourceRecord?.status || null,
            completedAt: sourceRecord?.completedAt || null,
          }
        : null,
    };
  }

  async getHeroRecommendations(technicianId: number) {
    const works = await this.prisma.nailWork.findMany({
      where: { techId: technicianId, heroSlot: { not: null } },
      orderBy: { heroSlot: 'asc' },
      select: { id: true, title: true, coverUrl: true, heroSlot: true },
    });
    return { works: works.map(work => ({ ...work, coverUrl: work.coverUrl?.startsWith('/') ? `${UPLOAD_BASE_URL}${work.coverUrl}` : work.coverUrl })), limit: 3 };
  }

  async saveHeroRecommendations(technicianId: number, dto: SaveHeroRecommendationsDto) {
    if (dto.workIds.length > 3 || new Set(dto.workIds).size !== dto.workIds.length) {
      throw new BadRequestException('客户首页最多推荐 3 个不同作品');
    }
    await this.prisma.$transaction(async (tx) => {
      const current = await tx.nailWork.findMany({
        where: { techId: technicianId, heroSlot: { not: null } },
        orderBy: { heroSlot: 'asc' },
        select: { id: true },
      });
      const ids = current.map((work) => work.id);
      if (JSON.stringify(ids) === JSON.stringify(dto.workIds)) return;
      if (JSON.stringify(ids) !== JSON.stringify(dto.expectedWorkIds)) {
        throw new ConflictException('推荐作品已变更，请刷新后重试');
      }
      const eligible = await tx.nailWork.count({ where: {
        id: { in: dto.workIds }, techId: technicianId, isVisible: true,
        visibilityScope: 'public', publicationStatus: 'approved', archivedAt: null,
        coverUrl: { not: null },
      } });
      if (eligible !== dto.workIds.length) {
        throw new BadRequestException('仅可推荐本人公开可见、审核通过、未归档且有封面的作品');
      }
      await tx.nailWork.updateMany({
        where: { techId: technicianId, heroSlot: { not: null } }, data: { heroSlot: null },
      });
      for (const [index, id] of dto.workIds.entries()) {
        await tx.nailWork.update({ where: { id }, data: { heroSlot: index + 1 } });
      }
    });
    return this.getHeroRecommendations(technicianId);
  }

  async getPromotion(technicianId: number, workId: number) {
    const work = await this.prisma.nailWork.findFirst({
      where: { id: workId, techId: technicianId },
      select: { id: true },
    });
    if (!work) throw new NotFoundException('作品不存在');
    const promotion = await this.prisma.workPromotion.findUnique({ where: { workId } });
    return this.mapPromotion(promotion);
  }

  async savePromotion(technicianId: number, workId: number, dto: SaveWorkPromotionDto) {
    const work = await this.prisma.nailWork.findFirst({
      where: { id: workId, techId: technicianId },
      select: { id: true, standardPriceFen: true },
    });
    if (!work) throw new NotFoundException('作品不存在');
    if (dto.enabled === true && dto.discountAmountFen <= 0) {
      throw new BadRequestException('开启优惠时请填写大于 0 的优惠金额');
    }
    if (dto.discountAmountFen > (work.standardPriceFen || 0)) {
      throw new BadRequestException('优惠金额不能超过作品综合报价');
    }
    const startsAt = dto.startsAt ? new Date(dto.startsAt) : null;
    const endsAt = dto.endsAt ? new Date(dto.endsAt) : null;
    if ((startsAt && Number.isNaN(startsAt.getTime())) || (endsAt && Number.isNaN(endsAt.getTime()))) {
      throw new BadRequestException('优惠时间格式无效');
    }
    if (startsAt && endsAt && endsAt <= startsAt) throw new BadRequestException('优惠结束时间必须晚于开始时间');
    const promotion = await this.prisma.workPromotion.upsert({
      where: { workId },
      create: {
        workId,
        technicianId,
        title: dto.title?.trim() || '作品分享优惠',
        discountAmountFen: dto.discountAmountFen,
        enabled: dto.enabled === true,
        startsAt,
        endsAt,
      },
      update: {
        title: dto.title?.trim() || '作品分享优惠',
        discountAmountFen: dto.discountAmountFen,
        enabled: dto.enabled === true,
        startsAt,
        endsAt,
      },
    });
    return this.mapPromotion(promotion);
  }

  async create(technicianId: number, dto: CreateWorkDto) {
    const createRequestId = dto.createRequestId?.trim() || undefined;
    if (createRequestId) {
      const existing = await this.prisma.nailWork.findFirst({
        where: { techId: technicianId, createRequestId },
        select: { id: true },
      });
      if (existing) return this.findOne(technicianId, existing.id);
    }
    await this.subscriptions.assertCanCreateWork(technicianId);
    this.assertImageLimit(dto.images);
    const pricing = await this.resolveWorkPricing(
      technicianId,
      dto.selectedServiceIds,
      dto.standardPrice,
      dto.serviceCustomPrices,
    );
    const now = new Date();
    let work;
    try {
      work = await this.prisma.nailWork.create({
        data: {
          techId: technicianId,
          createRequestId,
          title: dto.title,
          coverUrl: dto.coverUrl ?? null,
          coverWidth: dto.coverWidth ?? null,
          coverHeight: dto.coverHeight ?? null,
          images: dto.images ?? null,
          description: dto.description ?? null,
          designIdea: dto.designIdea ?? null,
          suitableScene: dto.suitableScene ?? null,
          outfitSuggestion: dto.outfitSuggestion?.trim() || null,
          recommendationScore: dto.recommendationScore ?? null,
          tags: dto.tags ?? null,
          price: dto.price ?? null,
          serviceSubtotalFen: pricing.serviceSubtotalFen,
          standardPriceFen: pricing.standardPriceFen,
          totalDurationMinutes: pricing.totalDurationMinutes,
          serviceLines: {
            create: pricing.lines,
          },
          isVisible: dto.isVisible ?? true,
          sortOrder: dto.sortOrder ?? 0,
          publicationStatus: 'approved',
          publishedAt: now,
          assetStatus: 'public',
          publicAuthorizationStatus: 'authorized',
          reviewedAt: null,
          reviewedBy: null,
          reviewNote: null,
        },
        include: {
          likes: true,
          favorites: true,
          comments: true,
          serviceLines: { orderBy: { sortOrder: 'asc' } },
        },
      });
    } catch (error) {
      // 并发重试可能先命中唯一约束；回读同一美甲师的作品即可恢复原结果。
      if (createRequestId && error && typeof error === 'object' && (error as { code?: string }).code === 'P2002') {
        const existing = await this.prisma.nailWork.findFirst({
          where: { techId: technicianId, createRequestId },
          select: { id: true },
        });
        if (existing) return this.findOne(technicianId, existing.id);
      }
      throw error;
    }

    if (this.dingtalkAlert && work) {
      this.prisma.technician.findUnique({ where: { id: technicianId }, select: { name: true } }).then(tech => {
        this.dingtalkAlert?.notifyWorkSubmission({
          workId: work.id,
          title: work.title || '无标题作品',
          technicianId,
          technicianName: tech?.name,
        }).catch(() => {});
      }).catch(() => {});
    }

    return this.mapWork(work, technicianId);
  }

  async createDraft(technicianId: number, dto: UpdateWorkDto) {
    this.assertImageLimit(dto.images);
    const work = await this.prisma.nailWork.create({
      data: {
        techId: technicianId,
        title: dto.title?.trim() || null,
        coverUrl: dto.coverUrl ?? null,
        coverWidth: dto.coverWidth ?? null,
        coverHeight: dto.coverHeight ?? null,
        images: dto.images ?? null,
        description: dto.description ?? null,
        designIdea: dto.designIdea ?? null,
        suitableScene: dto.suitableScene ?? null,
        outfitSuggestion: dto.outfitSuggestion?.trim() || null,
        recommendationScore: dto.recommendationScore ?? null,
        tags: dto.tags ?? null,
        price: dto.price ?? null,
        isVisible: dto.isVisible ?? true,
        sortOrder: dto.sortOrder ?? 0,
        publicationStatus: 'draft',
      },
      include: { likes: true, favorites: true, comments: true },
    });
    return this.mapWork(work, technicianId);
  }

  async getAccessOptions(technicianId: number) {
    const customers = await this.prisma.customer.findMany({
      where: { technicianId },
      orderBy: { updatedAt: 'desc' },
      include: {
        orders: {
          where: { technicianId },
          orderBy: { startTime: 'desc' },
          select: {
            id: true,
            orderNo: true,
            startTime: true,
            serviceType: true,
            status: true,
          },
        },
      },
    });
    return customers.map((customer) => ({
      id: customer.id,
      name: customer.name,
      avatarUrl: customer.avatarUrl,
      clientUserId: customer.clientUserId,
      canAuthorize: Boolean(customer.clientUserId),
      orders: customer.orders,
    }));
  }

  async updateAccess(
    technicianId: number,
    workId: number,
    dto: UpdateWorkAccessDto,
  ) {
    const work = await this.prisma.nailWork.findFirst({
      where: { id: workId, techId: technicianId },
    });
    if (!work) throw new NotFoundException('作品不存在');

    const customerIds = dto.grants.map((grant) => grant.customerId);
    if (new Set(customerIds).size !== customerIds.length) {
      throw new BadRequestException('同一客户不能重复授权');
    }

    const customers = await this.prisma.customer.findMany({
      where: { id: { in: customerIds }, technicianId },
      select: { id: true, clientUserId: true },
    });
    if (customers.length !== customerIds.length)
      throw new BadRequestException('包含无效客户');
    const customerById = new Map(customers.map((item) => [item.id, item]));

    for (const grant of dto.grants) {
      const customer = customerById.get(grant.customerId)!;
      if (!customer.clientUserId)
        throw new BadRequestException('客户尚未绑定客户端账号，不能授权');
      if (grant.orderId) {
        const order = await this.prisma.order.findFirst({
          where: {
            id: grant.orderId,
            technicianId,
            customerId: grant.customerId,
          },
          select: { id: true },
        });
        if (!order) throw new BadRequestException('关联订单不属于所选客户');
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.nailWorkShareGrant.updateMany({
        where: { workId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.nailWorkClientAccess.deleteMany({ where: { workId } });
      for (const grant of dto.grants) {
        const customer = customerById.get(grant.customerId)!;
        await tx.nailWorkClientAccess.create({
          data: {
            workId,
            customerId: grant.customerId,
            clientUserId: customer.clientUserId,
            orderId: grant.orderId,
            canView: grant.canView,
            canShare: grant.canShare,
            canFavorite: grant.canFavorite,
            canLike: grant.canLike,
            canComment: grant.canComment,
          },
        });
      }
      const isPublicWork = dto.visibilityScope === 'public';
      await tx.nailWork.update({
        where: { id: workId },
        data: {
          visibilityScope: dto.visibilityScope,
          ...(work.publicationStatus === 'approved'
            ? {
                assetStatus: isPublicWork ? 'public' : 'internal',
                publicAuthorizationStatus: isPublicWork ? 'authorized' : 'pending',
              }
            : {}),
        },
      });
    });

    return this.findOne(technicianId, workId);
  }

  async update(technicianId: number, id: number, dto: UpdateWorkDto) {
    this.assertImageLimit(dto.images);
    const existing = await this.prisma.nailWork.findFirst({
      where: { id, techId: technicianId },
    });

    if (!existing) {
      throw new NotFoundException('作品不存在');
    }

    if (existing.publicationStatus === 'draft') {
      await this.subscriptions.assertCanCreateWork(technicianId);
    }

    const pricing =
      dto.selectedServiceIds !== undefined || dto.standardPrice !== undefined
        ? await this.resolveWorkPricing(
            technicianId,
            dto.selectedServiceIds ?? [],
            dto.standardPrice,
            dto.serviceCustomPrices,
          )
        : null;
    const work = await this.prisma.$transaction(async (tx) => {
      if (pricing) {
        await tx.nailWorkServiceLine.deleteMany({ where: { workId: id } });
      }
      return tx.nailWork.update({
        where: { id },
        data: {
          ...(dto.title !== undefined && { title: dto.title }),
          ...(dto.coverUrl !== undefined && { coverUrl: dto.coverUrl }),
          ...(dto.coverWidth !== undefined && { coverWidth: dto.coverWidth }),
          ...(dto.coverHeight !== undefined && { coverHeight: dto.coverHeight }),
          ...(dto.images !== undefined && { images: dto.images }),
          ...(dto.description !== undefined && {
            description: dto.description,
          }),
          ...(dto.designIdea !== undefined && { designIdea: dto.designIdea }),
          ...(dto.suitableScene !== undefined && {
            suitableScene: dto.suitableScene,
          }),
          ...(dto.outfitSuggestion !== undefined && {
            outfitSuggestion: dto.outfitSuggestion?.trim() || null,
          }),
          ...(dto.recommendationScore !== undefined && {
            recommendationScore: dto.recommendationScore,
          }),
          ...(dto.tags !== undefined && { tags: dto.tags }),
          ...(dto.price !== undefined && { price: dto.price }),
          ...(pricing && {
            serviceSubtotalFen: pricing.serviceSubtotalFen,
            standardPriceFen: pricing.standardPriceFen,
            totalDurationMinutes: pricing.totalDurationMinutes,
            serviceLines: { create: pricing.lines },
          }),
          ...(dto.isVisible !== undefined && { isVisible: dto.isVisible }),
          ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
          publicationStatus: 'approved',
          reviewNote: null,
          reviewedAt: null,
          reviewedBy: null,
          publishedAt: existing.publishedAt ?? new Date(),
          assetStatus:
            (existing.visibilityScope || 'public') === 'public'
              ? 'public'
              : 'internal',
          publicAuthorizationStatus:
            (existing.visibilityScope || 'public') === 'public'
              ? 'authorized'
              : 'pending',
        },
        include: {
          likes: true,
          favorites: true,
          comments: true,
          serviceLines: { orderBy: { sortOrder: 'asc' } },
        },
      });
    });

    return this.mapWork(work, technicianId);
  }

  async saveDraft(technicianId: number, id: number, dto: UpdateWorkDto) {
    this.assertImageLimit(dto.images);
    const existing = await this.prisma.nailWork.findFirst({
      where: { id, techId: technicianId },
    });
    if (!existing) throw new NotFoundException('作品不存在');

    const work = await this.prisma.nailWork.update({
      where: { id },
      data: {
        ...(dto.title !== undefined && { title: dto.title.trim() || null }),
        ...(dto.coverUrl !== undefined && { coverUrl: dto.coverUrl || null }),
        ...(dto.coverWidth !== undefined && { coverWidth: dto.coverWidth ?? null }),
        ...(dto.coverHeight !== undefined && { coverHeight: dto.coverHeight ?? null }),
        ...(dto.images !== undefined && { images: dto.images }),
        ...(dto.description !== undefined && {
          description: dto.description || null,
        }),
        ...(dto.designIdea !== undefined && {
          designIdea: dto.designIdea || null,
        }),
        ...(dto.suitableScene !== undefined && {
          suitableScene: dto.suitableScene || null,
        }),
        ...(dto.outfitSuggestion !== undefined && {
          outfitSuggestion: dto.outfitSuggestion?.trim() || null,
        }),
        ...(dto.recommendationScore !== undefined && {
          recommendationScore: dto.recommendationScore,
        }),
        ...(dto.tags !== undefined && { tags: dto.tags || null }),
        ...(dto.price !== undefined && { price: dto.price }),
        ...(dto.isVisible !== undefined && { isVisible: dto.isVisible }),
        publicationStatus: 'draft',
        reviewNote: null,
        reviewedAt: null,
        reviewedBy: null,
        publishedAt: null,
        isHomepageFeatured: false,
      },
      include: { likes: true, favorites: true, comments: true },
    });
    return this.mapWork(work, technicianId);
  }

  async publish(technicianId: number, id: number) {
    const existing = await this.prisma.nailWork.findFirst({
      where: { id, techId: technicianId },
      include: { clientAccesses: true },
    });
    if (!existing) throw new NotFoundException('作品不存在');
    if (!existing.title?.trim())
      throw new BadRequestException('请输入作品标题');
    if (!existing.coverUrl?.trim())
      throw new BadRequestException('请上传封面图片');
    if (
      existing.visibilityScope === 'authorized_clients' &&
      existing.clientAccesses.length === 0
    ) {
      throw new BadRequestException('客户专属作品至少需要授权一位客户');
    }
    if (existing.publicationStatus !== 'draft') {
      throw new BadRequestException('当前作品状态不能重复发布');
    }
    await this.subscriptions.assertCanCreateWork(technicianId);
    const isPublicWork = (existing.visibilityScope || 'public') === 'public';
    const work = await this.prisma.nailWork.update({
      where: { id },
      data: {
        publicationStatus: 'approved',
        reviewNote: null,
        reviewedAt: null,
        reviewedBy: null,
        publishedAt: new Date(),
        assetStatus: isPublicWork ? 'public' : 'internal',
        publicAuthorizationStatus: isPublicWork ? 'authorized' : 'pending',
      },
      include: { likes: true, favorites: true, comments: true },
    });
    return this.mapWork(work, technicianId);
  }

  async createFromOrder(technicianId: number, orderId: number) {
    const existing = await this.prisma.nailWork.findUnique({
      where: { sourceOrderId: orderId },
      select: { id: true, techId: true },
    });
    if (existing) {
      if (existing.techId !== technicianId)
        throw new NotFoundException('已完成订单不存在');
      const record = await this.prisma.serviceRecord.findUnique({
        where: { orderId },
      });
      if (record?.status === 'complete')
        return this.updatePreparationFromRecord(technicianId, existing.id, record.id);
      return this.findOne(technicianId, existing.id);
    }
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, technicianId, status: 'completed' },
      include: {
        service: { select: { name: true } },
        serviceRecord: {
          select: {
            id: true,
            status: true,
            actualAmount: true,
            tools: true,
            materials: true,
            techniques: true,
            nailCondition: true,
            nextServiceNotes: true,
            actualStartTime: true,
            actualEndTime: true,
            photos: {
              where: { stage: 'after' },
              orderBy: { sortOrder: 'asc' },
              select: { url: true },
            },
          },
        },
        serviceLines: { orderBy: { sortOrder: 'asc' } },
      },
    });
    if (!order) throw new NotFoundException('已完成订单不存在');
    const recordPhotos = (order.serviceRecord?.photos || []).map((photo) => photo.url);
    const clientPhotos = this.parseStoredImageUrls(order.clientPhotos);
    const images = recordPhotos.length
      ? recordPhotos
      : clientPhotos.length
        ? clientPhotos
      : this.parseStoredImageUrls(order.customImages);
    const baseLines = (order.serviceLines || []).filter(line => line.source !== 'surcharge');
    const baseSummary = summarizeSnapshotLines(baseLines);
    const amount = baseLines.length
      ? baseSummary.serviceSubtotalFen / 100
      : order.serviceRecord?.actualAmount ?? order.actualAmount ?? order.quotePrice ?? 0;
    const work = await this.prisma.$transaction(async (tx) => {
      const created = await tx.nailWork.create({
        data: {
          techId: technicianId,
          sourceOrderId: order.id,
          serviceSubtotalFen: baseSummary.serviceSubtotalFen,
          totalDurationMinutes: baseSummary.totalDurationMinutes,
          standardPriceFen: baseSummary.serviceSubtotalFen || null,
          serviceLines: { create: baseLines.map(({ serviceId, servicePublicIdSnapshot, nameSnapshot, unitPriceFen, durationMinutes, quantity, subtotalFen, sortOrder }) => ({ serviceId, servicePublicIdSnapshot, nameSnapshot, unitPriceFen, durationMinutes, quantity, subtotalFen, sortOrder })) },
          visibilityScope: 'authorized_clients',
          serviceId: order.serviceId,
          title: order.service?.name
            ? `${order.service.name}服务案例`
            : '服务案例',
          coverUrl: images[0] || null,
          images: JSON.stringify(images.slice(0, 9)),
          price: amount,
          referencePriceMinFen: Math.round(amount * 100),
          assetStatus: 'draft',
          publicationStatus: 'draft',
          publicAuthorizationStatus: 'pending',
          isVisible: false,
          ...(order.serviceRecord?.status === 'complete'
            ? {
                preparation: {
                  create: {
                    tools: order.serviceRecord.tools,
                    materials: order.serviceRecord.materials,
                    steps: order.serviceRecord.techniques,
                    estimatedMinutes:
                      order.serviceRecord.actualStartTime && order.serviceRecord.actualEndTime
                        ? Math.max(
                            1,
                            Math.round(
                              (order.serviceRecord.actualEndTime.getTime() -
                                order.serviceRecord.actualStartTime.getTime()) /
                                60000,
                            ),
                          )
                        : null,
                    sourceRecordId: order.serviceRecord.id,
                    sourceRecordCount: 1,
                  },
                },
              }
            : {}),
        },
      });
      await tx.nailWorkClientAccess.create({
        data: {
          workId: created.id,
          customerId: order.customerId,
          clientUserId: order.clientUserId,
          orderId: order.id,
          canView: true,
          canShare: false,
          canFavorite: true,
          canLike: true,
          canComment: true,
        },
      });
      return created;
    }).catch(async (error) => {
      if (error.code !== 'P2002') throw error;
      const existing = await this.prisma.nailWork.findUnique({ where: { sourceOrderId: orderId } });
      if (!existing || existing.techId !== technicianId) throw error;
      return existing;
    });
    return this.findOne(technicianId, work.id);
  }

  async updatePreparationFromRecord(
    technicianId: number,
    workId: number,
    recordId: number,
  ) {
    const work = await this.prisma.nailWork.findFirst({
      where: { id: workId, techId: technicianId },
      select: { id: true },
    });
    if (!work) {
      throw new NotFoundException('作品不存在');
    }

    const record = await this.prisma.serviceRecord.findUnique({
      where: { id: recordId },
    });
    if (!record || record.technicianId !== technicianId) {
      throw new NotFoundException('服务记录不存在');
    }
    if (record.status !== 'complete') {
      throw new BadRequestException('美甲记录完善后才能同步作品制作方案');
    }

    const estimatedMinutes =
      record.actualStartTime && record.actualEndTime
        ? Math.max(
            1,
            Math.round(
              (record.actualEndTime.getTime() -
                record.actualStartTime.getTime()) /
                60000,
            ),
          )
        : null;
    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.workPreparation.findUnique({
        where: { workId },
        select: {
          tools: true,
          materials: true,
          preparation: true,
          steps: true,
          riskNotes: true,
          estimatedMinutes: true,
          sourceRecordId: true,
          sourceRecordCount: true,
          version: true,
        },
      });
      const isNewSource = existing?.sourceRecordId !== record.id;
      const sourceRecordCount =
        (existing?.sourceRecordCount || 0) +
        (isNewSource ? 1 : 0);
      const version = existing ? (existing.version || 1) + (isNewSource ? 1 : 0) : 1;
      const data = {
        tools: mergeReusableList(existing?.tools, record.tools),
        materials: mergeReusableList(existing?.materials, record.materials),
        steps: record.techniques?.trim() || existing?.steps || null,
        estimatedMinutes: estimatedMinutes || existing?.estimatedMinutes || null,
        sourceRecordId: record.id,
        version,
      };

      await tx.workPreparation.upsert({
        where: { workId },
        create: { workId, ...data, sourceRecordCount },
        update: { ...data, sourceRecordCount },
      });

      if (isNewSource) {
        await tx.workPreparationRevision.create({
          data: {
            workId,
            technicianId,
            sourceRecordId: record.id,
            version,
            tools: data.tools,
            materials: data.materials,
            preparation: existing?.preparation || null,
            steps: data.steps,
            riskNotes: existing?.riskNotes || null,
            estimatedMinutes: data.estimatedMinutes,
          },
        });
      }
    });

    return this.findOne(technicianId, workId);
  }

  private assertImageLimit(images?: string) {
    if (!images) return;
    try {
      const parsed = JSON.parse(images);
      if (!Array.isArray(parsed)) throw new Error('not array');
      if (parsed.length > 9) {
        throw new BadRequestException('每个作品最多上传 9 张图片');
      }
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new BadRequestException('作品图片列表格式无效');
    }
  }

  async remove(technicianId: number, id: number) {
    const existing = await this.prisma.nailWork.findFirst({
      where: { id, techId: technicianId },
    });

    if (!existing) {
      throw new NotFoundException('作品不存在');
    }

    const imageUrls = [
      existing.coverUrl,
      ...this.parseStoredImageUrls(existing.images),
    ].filter((url): url is string => Boolean(url));
    const assets = imageUrls.length
      ? await this.prisma.uploadedAsset.findMany({
          where: {
            technicianId,
            deletedAt: null,
            url: { in: imageUrls },
          },
        })
      : [];

    await this.prisma.nailWork.delete({
      where: { id },
    });
    let cleanupPending = 0;
    for (const asset of assets) {
      try {
        await this.storage.deleteImageVariants([
          asset.highUrl,
          asset.mediumUrl,
          asset.thumbnailUrl,
        ]);
        await this.prisma.uploadedAsset.update({
          where: { id: asset.id },
          data: { deletedAt: new Date() },
        });
        await this.subscriptions.releaseStorageUsage(
          technicianId,
          asset.bytesStored,
        );
      } catch {
        cleanupPending += 1;
      }
    }

    return { success: true, cleanupPending };
  }

  private parseStoredImageUrls(images?: string | null) {
    if (!images) return [];
    try {
      const parsed = JSON.parse(images);
      return Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === 'string')
        : [];
    } catch {
      return [];
    }
  }

  async toggleVisible(technicianId: number, id: number) {
    const existing = await this.prisma.nailWork.findFirst({
      where: { id, techId: technicianId },
    });

    if (!existing) {
      throw new NotFoundException('作品不存在');
    }

    const work = await this.prisma.nailWork.update({
      where: { id },
      data: { isVisible: !existing.isVisible },
      include: {
        likes: true,
        favorites: true,
        comments: true,
      },
    });

    return this.mapWork(work, technicianId);
  }

  // Like functionality
  async likeWork(workId: number, technicianId?: number, clientId?: number) {
    if (!technicianId && !clientId) {
      throw new BadRequestException(
        'Must provide either technicianId or clientId',
      );
    }

    const existing = await this.prisma.nailWorkLike.findFirst({
      where: {
        workId,
        ...(technicianId ? { technicianId } : { clientId }),
      },
    });

    if (existing) {
      // Unlike
      await this.prisma.nailWorkLike.delete({
        where: { id: existing.id },
      });
      return { liked: false };
    }

    // Like
    await this.prisma.nailWorkLike.create({
      data: {
        workId,
        technicianId,
        clientId,
      },
    });
    return { liked: true };
  }

  // Favorite functionality
  async favoriteWork(workId: number, technicianId?: number, clientId?: number) {
    if (!technicianId && !clientId) {
      throw new BadRequestException(
        'Must provide either technicianId or clientId',
      );
    }

    const existing = await this.prisma.nailWorkFavorite.findFirst({
      where: {
        workId,
        ...(technicianId ? { technicianId } : { clientId }),
      },
    });

    if (existing) {
      // Remove favorite
      await this.prisma.nailWorkFavorite.delete({
        where: { id: existing.id },
      });
      return { favorited: false };
    }

    // Add favorite
    await this.prisma.nailWorkFavorite.create({
      data: {
        workId,
        technicianId,
        clientId,
      },
    });
    return { favorited: true };
  }

  async togglePinned(technicianId: number, id: number) {
    const existing = await this.prisma.nailWork.findFirst({
      where: { id, techId: technicianId },
    });

    if (!existing) {
      throw new NotFoundException('作品不存在');
    }

    const work = await this.prisma.nailWork.update({
      where: { id },
      data: { isPinned: !existing.isPinned },
      include: {
        likes: true,
        favorites: true,
        comments: true,
        technician: { select: { name: true } },
      },
    });

    return this.mapWork(work, technicianId);
  }

  async toggleFeatured(technicianId: number, id: number) {
    const existing = await this.prisma.nailWork.findFirst({
      where: { id, techId: technicianId },
      select: { id: true, isFeatured: true },
    });

    if (!existing) {
      throw new NotFoundException('作品不存在');
    }

    const work = await this.prisma.nailWork.update({
      where: { id },
      data: { isFeatured: !existing.isFeatured },
      include: {
        likes: true,
        favorites: true,
        comments: true,
        technician: { select: { name: true } },
      },
    });

    return this.mapWork(work, technicianId);
  }

  async getComments(workId: number, currentTechnicianId?: number) {
    const comments = await this.prisma.nailWorkComment.findMany({
      where: { workId, parentId: null },
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
      include: {
        client: { select: { id: true, nickname: true, avatarUrl: true } },
        technician: { select: { id: true, name: true, avatarUrl: true } },
        replies: {
          orderBy: { createdAt: 'asc' },
          include: {
            client: { select: { id: true, nickname: true, avatarUrl: true } },
            technician: { select: { id: true, name: true, avatarUrl: true } },
          },
        },
      },
    });

    // Map comments with user info
    const mapped = comments.map((c) => this.mapComment(c, currentTechnicianId));

    // Separate pinned and non-pinned, hidden go to bottom
    const pinned = mapped.filter((c) => c.isPinned);
    const normal = mapped.filter((c) => !c.isPinned && !c.isHidden);
    const hidden = mapped.filter((c) => c.isHidden && !c.isPinned);

    return [...pinned, ...normal, ...hidden];
  }

  async addComment(
    workId: number,
    content: string,
    technicianId?: number,
    clientId?: number,
    parentId?: number,
  ) {
    if (!technicianId && !clientId) {
      throw new BadRequestException(
        'Must provide either technicianId or clientId',
      );
    }

    // Validate parent comment exists and belongs to same work
    if (parentId) {
      const parent = await this.prisma.nailWorkComment.findFirst({
        where: { id: parentId, workId },
      });
      if (!parent) {
        throw new NotFoundException('回复的评论不存在');
      }
    }

    const comment = await this.prisma.nailWorkComment.create({
      data: {
        workId,
        content,
        technicianId,
        clientId,
        parentId,
      },
      include: {
        client: { select: { id: true, nickname: true, avatarUrl: true } },
        technician: { select: { id: true, name: true, avatarUrl: true } },
      },
    });

    return this.mapComment(comment, technicianId);
  }

  async deleteComment(commentId: number, technicianId: number) {
    const comment = await this.prisma.nailWorkComment.findFirst({
      where: { id: commentId },
      include: { work: true, replies: true },
    });

    if (!comment) {
      throw new NotFoundException('评论不存在');
    }

    if (
      comment.work.techId !== technicianId &&
      comment.technicianId !== technicianId
    ) {
      throw new BadRequestException('无权删除此评论');
    }

    // If has replies, soft delete (keep for context)
    if (comment.replies && comment.replies.length > 0) {
      await this.prisma.nailWorkComment.update({
        where: { id: commentId },
        data: { content: '该评论已被删除', clientId: null, technicianId: null },
      });
    } else {
      // No replies, hard delete
      await this.prisma.nailWorkComment.delete({
        where: { id: commentId },
      });
    }

    return { success: true };
  }

  async pinComment(commentId: number, technicianId: number) {
    const comment = await this.prisma.nailWorkComment.findFirst({
      where: { id: commentId },
      include: { work: true },
    });

    if (!comment) {
      throw new NotFoundException('评论不存在');
    }

    if (comment.work.techId !== technicianId) {
      throw new BadRequestException('无权操作此评论');
    }

    if (comment.isPinned) {
      // Unpin
      await this.prisma.nailWorkComment.update({
        where: { id: commentId },
        data: { isPinned: false },
      });
      return { pinned: false };
    }

    // Unpin all other comments for this work first (only one pinned at a time)
    await this.prisma.nailWorkComment.updateMany({
      where: { workId: comment.workId, isPinned: true },
      data: { isPinned: false },
    });

    // Pin this comment
    await this.prisma.nailWorkComment.update({
      where: { id: commentId },
      data: { isPinned: true },
    });
    return { pinned: true };
  }

  async hideComment(commentId: number, technicianId: number) {
    const comment = await this.prisma.nailWorkComment.findFirst({
      where: { id: commentId },
      include: { work: true },
    });

    if (!comment) {
      throw new NotFoundException('评论不存在');
    }

    if (comment.work.techId !== technicianId) {
      throw new BadRequestException('无权操作此评论');
    }

    await this.prisma.nailWorkComment.update({
      where: { id: commentId },
      data: { isHidden: !comment.isHidden },
    });
    return { hidden: !comment.isHidden };
  }

  async markCommentsAsRead(workId: number, technicianId: number) {
    // Verify the work belongs to this technician
    const work = await this.prisma.nailWork.findFirst({
      where: { id: workId, techId: technicianId },
    });

    if (!work) {
      throw new NotFoundException('作品不存在');
    }

    // Mark all unread comments as read
    await this.prisma.nailWorkComment.updateMany({
      where: { workId, isRead: false },
      data: { isRead: true },
    });

    return { success: true };
  }

  async incrementViewCount(workId: number) {
    await this.prisma.nailWork.update({
      where: { id: workId },
      data: { viewCount: { increment: 1 } },
    });
  }

  async markLikesAsRead(workId: number, technicianId: number) {
    const work = await this.prisma.nailWork.findFirst({
      where: { id: workId, techId: technicianId },
    });

    if (!work) {
      throw new NotFoundException('作品不存在');
    }

    await this.prisma.nailWorkLike.updateMany({
      where: { workId, isRead: false },
      data: { isRead: true },
    });

    return { success: true };
  }

  async markFavoritesAsRead(workId: number, technicianId: number) {
    const work = await this.prisma.nailWork.findFirst({
      where: { id: workId, techId: technicianId },
    });

    if (!work) {
      throw new NotFoundException('作品不存在');
    }

    await this.prisma.nailWorkFavorite.updateMany({
      where: { workId, isRead: false },
      data: { isRead: true },
    });

    return { success: true };
  }

  private toAbsoluteUrl(url: string | null): string | null {
    if (!url) return null;
    if (url.startsWith('http')) return url;
    return `${UPLOAD_BASE_URL}${url}`;
  }

  private mapComment(comment: any, currentTechnicianId?: number) {
    const isAuthor = comment.technicianId === currentTechnicianId;
    const user = comment.technician
      ? {
          id: comment.technician.id,
          name: comment.technician.name,
          avatarUrl: this.toAbsoluteUrl(comment.technician.avatarUrl),
          role: 'technician' as const,
        }
      : comment.client
        ? {
            id: comment.client.id,
            name: comment.client.nickname || '客户',
            avatarUrl: this.toAbsoluteUrl(comment.client.avatarUrl),
            role: 'client' as const,
          }
        : {
            id: 0,
            name: '已删除用户',
            avatarUrl: null,
            role: 'unknown' as const,
          };

    return {
      id: comment.id,
      workId: comment.workId,
      parentId: comment.parentId,
      content: comment.content,
      isPinned: comment.isPinned ?? false,
      isHidden: comment.isHidden ?? false,
      isRead: comment.isRead ?? false,
      isAuthor,
      user,
      replies: (comment.replies || []).map((r: any) =>
        this.mapComment(r, currentTechnicianId),
      ),
      createdAt: comment.createdAt,
      updatedAt: comment.updatedAt,
    };
  }

  private async resolveWorkPricing(
    technicianId: number,
    selectedServiceIds: string[],
    standardPrice?: number,
    serviceCustomPrices?: Record<string, number>,
  ) {
    if (!selectedServiceIds.length) {
      throw new BadRequestException('请选择至少一项作品基础服务');
    }
    if (
      standardPrice == null ||
      !Number.isFinite(standardPrice) ||
      standardPrice <= 0
    ) {
      throw new BadRequestException('请填写作品标准报价');
    }
    const services = await this.prisma.service.findMany({
      where: {
        technicianId,
        publicId: { in: selectedServiceIds },
        category: { notIn: SURCHARGE_CATEGORIES },
        isBookable: true,
        archivedAt: null,
      },
      select: {
        id: true,
        publicId: true,
        name: true,
        priceMinFen: true,
        durationMinutes: true,
      },
    });
    const uniqueIds = Array.from(new Set(selectedServiceIds));
    const lines = buildServiceSnapshotLines(
      services,
      uniqueIds.map((servicePublicId) => {
        const customPrice = serviceCustomPrices ? serviceCustomPrices[servicePublicId] : undefined;
        const unitPriceFen = customPrice != null && Number(customPrice) >= 0
          ? Math.round(Number(customPrice) * 100)
          : undefined;
        return {
          servicePublicId,
          quantity: 1,
          unitPriceFen,
        };
      }),
    );
    const summary = summarizeSnapshotLines(lines);
    return {
      lines,
      ...summary,
      standardPriceFen: Math.round(standardPrice * 100),
    };
  }

  private mapWork(
    work: {
      id: number;
      title: string | null;
      coverUrl: string | null;
      coverWidth?: number | null;
      coverHeight?: number | null;
      images: string | null;
      description: string | null;
      designIdea?: string | null;
      suitableScene?: string | null;
      outfitSuggestion?: string | null;
      recommendationScore?: number | null;
      tags: string | null;
      isVisible: boolean;
      isPinned?: boolean;
      isFeatured?: boolean;
      heroSlot?: number | null;
      archivedAt?: Date | null;
      sortOrder: number;
      price?: number | null;
      viewCount?: number;
      createdAt: Date;
      updatedAt: Date;
      likes?: {
        id: number;
        technicianId?: number | null;
        clientId?: number | null;
        isRead?: boolean;
      }[];
      favorites?: {
        id: number;
        technicianId?: number | null;
        clientId?: number | null;
        isRead?: boolean;
      }[];
      comments?: { id: number; isRead?: boolean }[];
      technician?: { id?: number; name: string | null; avatarUrl?: string | null; phone?: string | null };
      techId?: number;
      visibilityScope?: string;
      publicationStatus?: string;
      assetStatus?: string;
      publicAuthorizationStatus?: string;
      reviewNote?: string | null;
      publishedAt?: Date | null;
      clientAccesses?: any[];
      _count?: { shareEvents?: number };
      serviceSubtotalFen?: number;
      standardPriceFen?: number | null;
      totalDurationMinutes?: number;
      serviceLines?: any[];
      promotion?: any;
      preparation?: any;
      sourceOrders?: any[];
      sourceOrder?: any;
    },
    currentTechnicianId?: number,
  ) {
    const rawImageUrls = this.parseImageUrls(work.images, work.coverUrl);
    const imageUrls = rawImageUrls
      .map((url) => this.toAbsoluteUrl(url))
      .filter(Boolean) as string[];
    const coverUrl = this.toAbsoluteUrl(work.coverUrl) ?? imageUrls[0] ?? null;

    const completedOrderIds = new Set<number>();
    if (work.sourceOrder?.status === 'completed' && work.sourceOrder.id) {
      completedOrderIds.add(work.sourceOrder.id);
    }
    (work.sourceOrders || []).forEach((o: any) => {
      if (o.id && (o.status === 'completed' || !o.status)) completedOrderIds.add(o.id);
    });
    (work.clientAccesses || []).forEach((ca: any) => {
      if (ca.order?.status === 'completed' && ca.order.id) completedOrderIds.add(ca.order.id);
    });
    const completedBookingsCount = completedOrderIds.size;

    // Check if current technician has liked/favorited this work
    const isLiked = currentTechnicianId
      ? (work.likes?.some(
          (like) => like.technicianId === currentTechnicianId,
        ) ?? false)
      : false;
    const isFavorited = currentTechnicianId
      ? (work.favorites?.some(
          (fav) => fav.technicianId === currentTechnicianId,
        ) ?? false)
      : false;

    // Count unread comments
    const unreadComments = work.comments?.filter((c) => !c.isRead).length ?? 0;
    // Count unread likes and favorites
    const unreadLikes = work.likes?.filter((l) => !l.isRead).length ?? 0;
    const unreadFavorites =
      work.favorites?.filter((f) => !f.isRead).length ?? 0;

    return {
      id: work.id,
      title: work.title,
      coverUrl,
      coverWidth: work.coverWidth ?? null,
      coverHeight: work.coverHeight ?? null,
      imageUrls,
      description: work.description ?? null,
      designIdea: work.designIdea ?? null,
      suitableScene: work.suitableScene ?? null,
      outfitSuggestion: work.outfitSuggestion ?? null,
      recommendationScore: work.recommendationScore ?? null,
      tags: this.parseTags(work.tags ?? null),
      price: work.price ?? null,
      serviceSubtotalFen: work.serviceSubtotalFen ?? 0,
      standardPriceFen: work.standardPriceFen ?? null,
      standardPrice:
        work.standardPriceFen == null ? null : work.standardPriceFen / 100,
      totalDurationMinutes: work.totalDurationMinutes ?? 0,
      serviceLines: (work.serviceLines ?? []).map((line) => ({
        serviceId: line.servicePublicIdSnapshot ?? null,
        name: line.nameSnapshot,
        unitPriceFen: line.unitPriceFen,
        durationMinutes: line.durationMinutes,
        quantity: line.quantity,
        subtotalFen: line.subtotalFen,
      })),
      promotion: this.mapPromotion(work.promotion),
      isVisible: work.isVisible,
      isPinned: work.isPinned ?? false,
      isFeatured: work.isFeatured ?? false,
      heroSlot: work.heroSlot ?? null,
      archivedAt: work.archivedAt ?? null,
      visibilityScope: work.visibilityScope ?? 'public',
      publicationStatus: work.publicationStatus ?? 'pending',
      assetStatus: work.assetStatus ?? 'draft',
      publicAuthorizationStatus:
        work.publicAuthorizationStatus ?? 'pending',
      preparation: work.preparation ?? null,
      reviewNote: work.reviewNote ?? null,
      publishedAt: work.publishedAt ?? null,
      clientAccesses: work.clientAccesses ?? [],
      shareEventCount: work._count?.shareEvents ?? 0,
      sortOrder: work.sortOrder,
      viewCount: work.viewCount ?? 0,
      likeCount: work.likes?.length ?? 0,
      favoriteCount: work.favorites?.length ?? 0,
      commentCount: work.comments?.length ?? 0,
      unreadComments,
      unreadLikes,
      unreadFavorites,
      isLiked,
      isFavorited,
      completedBookingsCount,
      doneCount: completedBookingsCount,
      doneCountText: completedBookingsCount > 0 ? `${completedBookingsCount}人做过` : '',
      techId: work.techId ?? work.technician?.id ?? currentTechnicianId ?? null,
      technicianId: work.techId ?? work.technician?.id ?? currentTechnicianId ?? null,
      technicianName: work.technician?.name ?? '美甲师',
      technician: {
        id: work.techId ?? work.technician?.id ?? currentTechnicianId ?? null,
        name: work.technician?.name ?? '美甲师',
        avatarUrl: work.technician?.avatarUrl ?? null,
        phone: work.technician?.phone ?? null,
      },
      createdAt: work.createdAt,
      updatedAt: work.updatedAt,
    };
  }

  private mapPromotion(promotion: any) {
    if (!promotion) return null;
    const now = Date.now();
    const startsAt = promotion.startsAt ? new Date(promotion.startsAt) : null;
    const endsAt = promotion.endsAt ? new Date(promotion.endsAt) : null;
    return {
      id: promotion.id,
      title: promotion.title,
      discountAmountFen: promotion.discountAmountFen,
      discountAmount: promotion.discountAmountFen / 100,
      enabled: promotion.enabled,
      startsAt: promotion.startsAt,
      endsAt: promotion.endsAt,
      isActive: promotion.enabled && (!startsAt || startsAt.getTime() <= now) && (!endsAt || endsAt.getTime() > now),
    };
  }

  private parseImageUrls(images: string | null, coverUrl: string | null) {
    let list: string[] = [];
    if (images) {
      try {
        const parsed = JSON.parse(images);
        if (Array.isArray(parsed)) {
          list = parsed.filter(
            (item): item is string => typeof item === 'string',
          );
        }
      } catch {
        list = images
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);
      }
    }

    const merged: string[] = [];
    const seen = new Set<string>();
    const pushUnique = (raw: string | null | undefined) => {
      const trimmed = typeof raw === 'string' ? raw.trim() : '';
      if (!trimmed) return;
      const abs = this.toAbsoluteUrl(trimmed) || trimmed;
      if (seen.has(abs)) return;
      seen.add(abs);
      merged.push(trimmed);
    };

    if (coverUrl) pushUnique(coverUrl);
    list.forEach(pushUnique);
    return merged;
  }

  private parseTags(tags: string | null) {
    if (!tags) {
      return [];
    }

    let source: string[] = [];
    const trimmed = tags.trim();
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) source = parsed.map(String);
      } catch {}
    }
    if (!source.length) {
      source = trimmed.split(/[,，]/);
    }

    return [
      ...new Set(
        source
          .map((item) => {
            let str = String(item || '').trim();
            str = str.replace(/^[\["'\s\\]+|[\]"'\s\\]+$/g, '').trim();
            str = str.replace(/\\"/g, '').replace(/["']/g, '').trim();
            return str;
          })
          .filter(Boolean),
      ),
    ];
  }

  /** 批量操作作品（上下架/删除/标签/改价） */
  async batchAction(technicianId: number, dto: BatchWorksDto) {
    const ids = [...new Set(dto.workIds)];
    const owned = await this.prisma.nailWork.findMany({
      where: { id: { in: ids }, techId: technicianId },
      select: { id: true, tags: true },
    });
    if (owned.length !== ids.length) {
      throw new NotFoundException('部分作品不存在或无权操作');
    }

    if (dto.action === 'show' || dto.action === 'hide') {
      await this.prisma.nailWork.updateMany({
        where: { id: { in: ids }, techId: technicianId },
        data: { isVisible: dto.action === 'show' },
      });
      return { affected: ids.length };
    }

    if (dto.action === 'delete') {
      for (const id of ids) {
        await this.remove(technicianId, id);
      }
      return { affected: ids.length };
    }

    if (dto.action === 'update_price') {
      if (typeof dto.price !== 'number' || !Number.isFinite(dto.price) || dto.price <= 0) {
        throw new BadRequestException('请填写大于 0 的有效价格');
      }
      await this.prisma.nailWork.updateMany({
        where: { id: { in: ids }, techId: technicianId },
        data: { price: dto.price },
      });
      return { affected: ids.length };
    }

    const incomingTags = [...new Set((dto.tags || []).map((t) => t.trim()).filter(Boolean))];
    if (!incomingTags.length) {
      throw new BadRequestException('请至少选择一个标签');
    }

    await this.prisma.$transaction(
      owned.map((work) => {
        const current = this.parseTags(work.tags);
        const next =
          dto.action === 'add_tags'
            ? [...new Set([...current, ...incomingTags])]
            : current.filter((tag) => !incomingTags.includes(tag));
        return this.prisma.nailWork.update({
          where: { id: work.id },
          data: { tags: next.join(',') },
        });
      }),
    );

    return { affected: ids.length };
  }

  /** 批量更新作品排序权重 */
  async reorder(technicianId: number, orderedWorkIds: number[]) {
    const ids = [...new Set(orderedWorkIds)];
    const owned = await this.prisma.nailWork.findMany({
      where: { id: { in: ids }, techId: technicianId },
      select: { id: true },
    });
    if (owned.length !== ids.length) {
      throw new NotFoundException('部分作品不存在或无权操作');
    }

    await this.prisma.$transaction(
      ids.map((id, index) =>
        this.prisma.nailWork.update({
          where: { id },
          data: { sortOrder: index },
        }),
      ),
    );

    return { updated: ids.length };
  }
}
