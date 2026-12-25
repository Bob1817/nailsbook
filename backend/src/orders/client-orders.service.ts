import { OrdersService } from './orders.service';
import { depositFen, proposalSnapshot, SURCHARGE_CATEGORIES } from './booking-proposal';
import { assertBookingAccountState } from './booking-account-state';
import { BookingDaysService, assertSlotCapacityAvailable, businessDate, quickBookingEnabled, assertBookingDate } from './booking-days.service';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { PushService } from '../notifications/push.service';
import { ChatGateway } from '../chat/chat.gateway';
import { CreateClientOrderDto } from './dto/create-client-order.dto';
import { UpdateClientOrderDto } from './dto/update-client-order.dto';
import { CreateOrderFromDesignDto } from './dto/create-order-from-design.dto';
import { Prisma } from '@prisma/client';
import { ServiceReviewDto } from './dto/service-review.dto';
import { BookingMutexService } from './booking-mutex.service';
import { ReferralQualificationService } from '../referrals/referral-qualification.service';
import { RewardFundService } from '../referrals/reward-fund.service';
import { assertWithinServiceSchedule } from './order-work-schedule';
import { assertHomeService, homeServiceQuote } from '../technicians/service-forms';
import { bookingReadiness } from '../technicians/booking-readiness';
import { parseBusinessDateTime } from './business-time';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { revenueSnapshot } from './order-accounting';
import {
  DEFAULT_BOOKING_DURATION_MINUTES,
  throwIfBookingSlotConflict,
} from './booking-conflict';
import { buildDefaultServiceItems } from '../common/default-service-items';
import {
  assertLaunchShopService,
  isLaunchTechnician,
  isMiniProgramLaunchMode,
} from '../common/miniprogram-launch-mode';
import {
  buildServiceSnapshotLines,
  summarizeSnapshotLines,
} from './booking-pricing';
import { WechatSubscribeMessagesService } from '../wechat-subscribe-messages/wechat-subscribe-messages.service';
import { MarketingCampaignsService } from '../marketing-campaigns/marketing-campaigns.service';

import * as crypto from 'crypto';

type ShopBusinessHour = {
  weekday: number;
  start: string;
  end: string;
  closed?: boolean;
};

type ShopAddressConfig = {
  name: string;
  phone?: string;
  province?: string;
  city?: string;
  district?: string;
  detailAddress?: string;
  doorInfo?: string;
  enabled?: boolean;
  bookingSelected?: boolean;
  guidance?: { enabled?: boolean };
  businessHours?: ShopBusinessHour[];
};

@Injectable()
export class ClientOrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chatGateway: ChatGateway,
    private readonly push: PushService,
    @Optional() private readonly bookingMutex?: BookingMutexService,
    @Optional()
    private readonly referralQualification?: ReferralQualificationService,
    @Optional() private readonly rewardFunds?: RewardFundService,
    @Optional() private readonly subscriptions?: SubscriptionsService,
    @Optional() private readonly bookingDays?: BookingDaysService,
    @Optional() private readonly orders?: OrdersService,
    @Optional() private readonly wechatSubscribe?: WechatSubscribeMessagesService,
    @Optional() private readonly marketingCampaigns?: MarketingCampaignsService,
  ) {}

  async findTradeOrders(clientUserId: number, status?: string) {
    return this.prisma.bookingTradeOrder.findMany({
      where: {
        clientUserId,
        ...(status && status !== 'all' ? { status } : {}),
      },
      include: {
        booking: {
          include: {
            technician: { select: { id: true, name: true, avatarUrl: true } },
            paymentOrders: { orderBy: { createdAt: 'desc' } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async quoteHomeService(clientUserId: number, technicianId: number, addressId: number) {
    const binding = await this.prisma.clientTechBinding.findFirst({
      where: { clientId: clientUserId, techId: technicianId, status: 'active' }, include: { technician: true },
    });
    if (!binding || binding.technician.status !== 'active' || !binding.technician.homeService) throw new BadRequestException('该美甲师当前未开放上门美甲');
    const address = await this.prisma.clientAddress.findFirst({ where: { id: addressId, clientId: clientUserId } });
    if (!address) throw new NotFoundException('请选择本人保存的上门地址');
    return homeServiceQuote(binding.technician.homeServiceSettings, address);
  }

  async create(
    clientUserId: number,
    dto: CreateClientOrderDto,
    quoteOverride?: {
      serviceLines: Array<{
        serviceId: number | null;
        servicePublicIdSnapshot: string | null;
        nameSnapshot: string;
        unitPriceFen: number;
        durationMinutes: number;
        quantity: number;
        subtotalFen: number;
        sortOrder: number;
      }>;
      serviceSubtotalFen: number;
      finalPriceFen: number;
      totalDurationMinutes: number;
      quoteNo: string;
      quoteId?: number;
      quoteVersion?: number;
    },
  ) {
    assertLaunchShopService(dto.serviceType);
    if (!isLaunchTechnician(dto.techId)) {
      throw new NotFoundException('该美甲师暂未开放预约');
    }
    if (dto.applicationKey) {
      const existing = await this.prisma.order.findUnique({
        where: { applicationKey: dto.applicationKey },
        include: this.orderInclude(),
      });
      if (existing) {
        if (existing.clientUserId !== clientUserId || existing.technicianId !== dto.techId) {
          throw new BadRequestException('预约申请标识已被使用');
        }
        return this.mapOrder(existing);
      }
    }
    if (dto.referenceOnly && !dto.quickBooking) throw new BadRequestException('参考款式请通过极简预约提交');
    if (dto.quickBooking) {
      assertBookingDate(dto.serviceDate);
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(dto.startTime) || parseBusinessDateTime(dto.serviceDate, dto.startTime).getTime() <= Date.now()) throw new BadRequestException('请选择未来的预约时间');
    }
    const binding = await this.prisma.clientTechBinding.findFirst({
      where: {
        clientId: clientUserId,
        techId: dto.techId,
        status: 'active',
      },
      include: {
        technician: true,
      },
    });

    if (!binding) {
      throw new NotFoundException('您未绑定该美甲师');
    }

    if (binding.technician.status !== 'active') {
      throw new BadRequestException('该美甲师当前未开启接单');
    }
    if (dto.quickBooking && !quickBookingEnabled(dto.techId, binding.technician.quickBookingEnabled)) {
      throw new BadRequestException('该美甲师暂未开放极简预约');
    }
    const readiness = bookingReadiness(
      binding.technician,
      dto.serviceType as '上门美甲' | '到店美甲',
    );
    if (!readiness.ready) {
      throw new BadRequestException(readiness.issues[0]);
    }
    if (this.subscriptions) {
      await this.subscriptions.assertCanCreateBooking(dto.techId);
      await this.subscriptions.assertCanActivateCustomer(
        dto.techId,
        clientUserId,
      );
    }

    const sourceWork = dto.sourceWorkId
      ? await this.prisma.nailWork.findFirst({
          where: {
            id: dto.sourceWorkId,
            techId: dto.techId,
            isVisible: true,
            archivedAt: null,
            ...(dto.quickBooking ? { publicationStatus: 'approved' } : {}),
            ...(dto.sourceShareToken ? {
              publicationStatus: 'approved',
              shareGrants: {
                some: {
                  token: dto.sourceShareToken,
                  revokedAt: null,
                  expiresAt: { gt: new Date() },
                  access: { canView: true, canShare: true },
                },
              },
            } : { OR: [
              { visibilityScope: 'public' },
              {
                clientAccesses: {
                  some: { clientUserId, canView: true },
                },
              },
            ] }),
          },
          include: {
            serviceLines: { orderBy: { sortOrder: 'asc' } },
            promotion: true,
          },
        })
      : null;
    if (dto.sourceWorkId) {
      if (!sourceWork) {
        throw new NotFoundException('来源作品不存在或查看授权已失效');
      }
      if (
        !dto.referenceOnly && (!sourceWork.standardPriceFen ||
        sourceWork.serviceLines.length === 0)
      ) {
        throw new BadRequestException('该作品尚未配置标准服务与报价');
      }
    }

    const intentWorkIds = Array.from(new Set(dto.intentWorkIds ?? []));
    if (intentWorkIds.length > 0) {
      const availableIntentWorks = await this.prisma.nailWork.findMany({
        where: {
          id: { in: intentWorkIds },
          techId: dto.techId,
          isVisible: true,
          archivedAt: null,
          OR: [
            { visibilityScope: 'public' },
            {
              clientAccesses: {
                some: { clientUserId, canView: true },
              },
            },
          ],
        },
        select: { id: true },
      });
      if (availableIntentWorks.length !== intentWorkIds.length) {
        throw new BadRequestException('部分参考作品已失效，请重新选择');
      }
    }

    const isCustom =
      !sourceWork &&
      (!dto.selectedServiceIds || dto.selectedServiceIds.length === 0) &&
      (dto.customTitle ||
        dto.customDescription ||
        (dto.customImages && dto.customImages.length > 0));

    // chatMode: booking initiated from chat; service details agreed verbally, no content required
    if (
      !dto.chatMode && !dto.quickBooking &&
      !sourceWork &&
      !isCustom &&
      (!dto.selectedServiceIds || dto.selectedServiceIds.length === 0)
    ) {
      throw new BadRequestException('请选择至少一项服务内容或填写自定义需求');
    }

    const bookingType = quoteOverride
      ? 'quote'
      : sourceWork && !dto.referenceOnly
      ? 'work'
      : isCustom || dto.chatMode || dto.quickBooking
        ? 'custom'
        : 'standard';
    let serviceLines: Array<{
      serviceId: number | null;
      servicePublicIdSnapshot: string | null;
      nameSnapshot: string;
      unitPriceFen: number;
      durationMinutes: number;
      quantity: number;
      subtotalFen: number;
      sortOrder: number;
    }> = [];
    let selectedServices: Array<{ priceMinFen: number | null; depositMode: string; depositValue: number }> = [];
    if (sourceWork && !dto.referenceOnly) {
      serviceLines = sourceWork.serviceLines.map((line) => ({
        serviceId: line.serviceId,
        servicePublicIdSnapshot: line.servicePublicIdSnapshot,
        nameSnapshot: line.nameSnapshot,
        unitPriceFen: line.unitPriceFen,
        durationMinutes: line.durationMinutes,
        quantity: line.quantity,
        subtotalFen: line.subtotalFen,
        sortOrder: line.sortOrder,
      }));
    } else if (bookingType === 'standard') {
      await this.ensureStructuredServices(
        dto.techId,
        binding.technician.serviceItems,
      );
      const requested = (dto.selectedServiceIds ?? []).map(
        (servicePublicId) => ({
          servicePublicId,
        }),
      );
      const services = await this.prisma.service.findMany({
        where: {
          technicianId: dto.techId,
          publicId: { in: dto.selectedServiceIds ?? [] },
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
          depositMode: true,
          depositValue: true,
        },
      });
      selectedServices = services;
      serviceLines = buildServiceSnapshotLines(services, requested);
    }
    if (quoteOverride) serviceLines = quoteOverride.serviceLines;
    const summary = summarizeSnapshotLines(serviceLines);
    const totalDurationMinutes =
      quoteOverride?.totalDurationMinutes ??
      (bookingType === 'custom' ? 0 : summary.totalDurationMinutes);
    const availabilityDuration =
      totalDurationMinutes || DEFAULT_BOOKING_DURATION_MINUTES;
    const serviceSubtotalFen =
      quoteOverride?.serviceSubtotalFen ?? summary.serviceSubtotalFen;
    const homeQuote = dto.serviceType === '上门美甲'
      ? await this.quoteHomeService(clientUserId, dto.techId, dto.addressId || 0) : null;
    const homeServiceFeeFen = homeQuote?.feeFen || 0;
    if (dto.serviceType === '上门美甲' && dto.expectedHomeServiceFeeFen !== undefined && dto.expectedHomeServiceFeeFen !== homeServiceFeeFen) {
      throw new BadRequestException('上门费用已更新，请重新确认地址和费用后提交');
    }
    const preDiscountBaseFen =
      quoteOverride?.finalPriceFen ??
      (bookingType === 'work'
        ? sourceWork!.standardPriceFen
        : bookingType === 'standard'
          ? serviceSubtotalFen
          : null);
    let promoDiscountFen = 0;
    let appliedPromoSnapshot: Record<string, any> | null = null;
    let appliedActivityId: number | null = null;
    if (
      dto.appliedActivityId &&
      !quoteOverride &&
      bookingType !== 'custom' &&
      preDiscountBaseFen != null &&
      this.marketingCampaigns
    ) {
      const matchedPromo = await this.marketingCampaigns.resolvePromoForOrder({
        technicianId: dto.techId,
        clientUserId,
        appliedActivityId: dto.appliedActivityId,
        serviceDate: dto.serviceDate,
        startTime: dto.startTime,
        items: serviceLines.map((line) => ({
          servicePublicId: line.servicePublicIdSnapshot || undefined,
          name: line.nameSnapshot,
          unitPriceFen: line.unitPriceFen,
          quantity: line.quantity,
        })),
        sourceWorkId: bookingType === 'work' ? dto.sourceWorkId ?? null : null,
        sourceWorkPriceFen: bookingType === 'work' ? sourceWork?.standardPriceFen ?? null : null,
        subtotalFen: preDiscountBaseFen,
      });
      if (
        dto.expectedDiscountFen !== undefined &&
        dto.expectedDiscountFen !== matchedPromo.discountFen
      ) {
        throw new BadRequestException('活动优惠金额已更新，请重新确认后提交');
      }
      promoDiscountFen = Math.min(preDiscountBaseFen, matchedPromo.discountFen);
      appliedActivityId = matchedPromo.activityId;
      appliedPromoSnapshot = matchedPromo.snapshot;
    }
    const basePriceFen =
      preDiscountBaseFen == null
        ? null
        : Math.max(0, preDiscountBaseFen - promoDiscountFen);
    const finalPriceFen = basePriceFen == null ? null : basePriceFen + homeServiceFeeFen;
    // Calculate deposit from per-service deposit settings (percentage based on post-discount total)
    let defaultDepositFen = 0;
    let depositModeSnapshot = 'none';
    let depositValueSnapshot = 0;
    if (bookingType === 'standard' && selectedServices.length > 0) {
      const discountRatio =
        preDiscountBaseFen && preDiscountBaseFen > 0 && basePriceFen != null
          ? basePriceFen / preDiscountBaseFen
          : 1;
      for (const svc of selectedServices) {
        if (svc.depositMode === 'fixed' && svc.depositValue > 0) {
          defaultDepositFen += svc.depositValue;
        } else if (svc.depositMode === 'percentage' && svc.depositValue > 0 && svc.priceMinFen) {
          defaultDepositFen += Math.round(svc.priceMinFen * discountRatio * svc.depositValue / 10000);
        }
      }
      depositModeSnapshot = defaultDepositFen > 0 ? 'fixed' : 'none';
    } else {
      // Fallback to technician-level deposit for work/custom bookings
      depositModeSnapshot = binding.technician.depositMode || 'none';
      depositValueSnapshot = binding.technician.depositValue || 0;
      defaultDepositFen = depositFen(finalPriceFen, depositModeSnapshot, depositValueSnapshot) ?? 0;
    }
    if ((dto.expectedPriceFen !== undefined && dto.expectedPriceFen !== finalPriceFen)) throw new BadRequestException('价格已更新，请重新加载预约信息后提交');
    const now = new Date();
    const sourcePromotion = !dto.referenceOnly && sourceWork?.promotion && sourceWork.promotion.enabled &&
      (!sourceWork.promotion.startsAt || sourceWork.promotion.startsAt <= now) &&
      (!sourceWork.promotion.endsAt || sourceWork.promotion.endsAt > now)
      ? sourceWork.promotion
      : null;
    assertWithinServiceSchedule(
      binding.technician.serviceSchedule,
      dto.serviceDate,
      dto.startTime,
      availabilityDuration,
    );

    if (dto.serviceType === '上门美甲') assertHomeService(binding.technician, dto.serviceDate, dto.startTime, availabilityDuration);
    const client = await this.prisma.clientUser.findUnique({
      where: { id: clientUserId },
    });

    if (!client) {
      throw new NotFoundException('客户不存在');
    }

    const { addressId, orderAddress, customerName } =
      await this.resolveOrderAddressAndCustomerName(
        clientUserId,
        client,
        binding.technician,
        dto,
        availabilityDuration,
      );
    const startTime = this.buildStartTime(dto.serviceDate, dto.startTime);
    const endTime = new Date(
      startTime.getTime() + totalDurationMinutes * 60 * 1000,
    );

    const createOrder = () =>
      this.prisma.$transaction(async (tx) => {
        if (quoteOverride?.quoteId) {
          const quote = await tx.bookingQuote.findUnique({ where: { id: quoteOverride.quoteId } });
          if (!quote || quote.clientUserId !== clientUserId ||
              quote.status !== 'accepted_pending_schedule' || quote.version !== quoteOverride.quoteVersion ||
              quote.expiresAt <= new Date()) {
            throw new BadRequestException('报价状态已变化，请重新确认');
          }
        }
        await assertBookingAccountState(tx, dto.techId, clientUserId);
        const serviceBlockEndTime = new Date(
          startTime.getTime() + availabilityDuration * 60000,
        );
        const preparedSlot = this.bookingDays
          ? await this.bookingDays.prepareSlot(
              tx,
              dto.techId,
              dto.serviceDate,
              serviceBlockEndTime,
            )
          : null;
        const blockEndTime = preparedSlot ? preparedSlot.blockEndTime : serviceBlockEndTime;
        await this.assertNoBlockedConflict(
          tx,
          dto.techId,
          startTime,
          blockEndTime,
          undefined,
          preparedSlot?.slotCapacity,
        );
        const customer = await tx.customer.upsert({
          where: {
            technicianId_clientUserId: {
              technicianId: dto.techId,
              clientUserId,
            },
          },
          update: {
            ...(orderAddress ? { address: orderAddress } : {}),
            archivedAt: null,
          },
          create: {
            technicianId: dto.techId,
            clientUserId,
            name: customerName,
            phone: client.phone,
            address: orderAddress,
            sourceType: 'booking',
          },
        });

        const createdOrder = await tx.order.create({
          data: {
            orderNo: this.generateOrderNo(),
            technicianId: dto.techId,
            customerId: customer.id,
            clientUserId,
            addressId,
            startTime,
            endTime,
            address: orderAddress,
            serviceType: dto.serviceType,
            homeServiceFeeFen,
            homeServiceDistanceKm: homeQuote?.distanceKm ?? null,
            remark: dto.remark ?? null,
            customTitle: quoteOverride
              ? `专属报价 ${quoteOverride.quoteNo}`
              : isCustom
              ? (dto.customTitle ?? null)
              : serviceLines.map((line) => line.nameSnapshot).join('、'),
            customDescription: dto.customDescription ?? null,
            customImages:
              dto.customImages && dto.customImages.length > 0
                ? JSON.stringify(dto.customImages)
                : null,
            sourceWorkId: dto.sourceWorkId ?? null,
            intentWorks:
              intentWorkIds.length > 0
                ? {
                    create: intentWorkIds.map((workId, sortOrder) => ({
                      workId,
                      sortOrder,
                    })),
                  }
                : undefined,
            promotionId: sourcePromotion?.id ?? null,
            bookingType,
            quickBooking: dto.quickBooking === true,
            depositModeSnapshot, depositValueSnapshot,
            depositAmount: defaultDepositFen == null ? null : defaultDepositFen / 100,
            acceptedProposal: finalPriceFen == null ? null : proposalSnapshot({
              startTime, endTime, address: orderAddress, serviceType: dto.serviceType,
              finalPriceFen, depositAmount: (defaultDepositFen || 0) / 100,
              depositModeSnapshot, depositValueSnapshot,
            }, serviceLines),
            serviceSubtotalFen,
            discountAmountFen:
              promoDiscountFen > 0
                ? promoDiscountFen
                : Math.max(
                    0,
                    serviceSubtotalFen - (basePriceFen ?? serviceSubtotalFen),
                  ),
            finalPriceFen,
            pricingDetails: appliedPromoSnapshot
              ? JSON.stringify({
                  appliedActivityId,
                  promoSnapshot: appliedPromoSnapshot,
                })
              : undefined,
            totalDurationMinutes,
            serviceLines:
              serviceLines.length > 0
                ? {
                    create: serviceLines.map((line) => ({
                      ...line,
                      source: bookingType,
                    })),
                  }
                : undefined,
            applicationKey: dto.applicationKey ?? null,
            bookingPhase: 'application',
            expectedDate: startTime,
            expectedTimeSlot: dto.startTime,
            confirmedStartTime: null,
            confirmedEndTime: null,
            quotePrice: finalPriceFen == null ? null : finalPriceFen / 100,
            status:
              bookingType === 'custom' ? 'pending_quote' : 'pending_confirm',
            source: 'client_webapp',
          },
          include: this.orderInclude(),
        });

        await tx.blockedTimeSlot.create({
          data: {
            techId: dto.techId,
            orderId: createdOrder.id,
            startTime,
            endTime: blockEndTime,
            reason: 'booking',
          },
        });

        await tx.conversionEvent.create({
          data: {
            eventId: `order-created-${createdOrder.id}`,
            technicianId: dto.techId,
            workId: dto.sourceWorkId ?? null,
            clientUserId,
            eventType: 'order_created',
            source: dto.sourceWorkId && (dto.sourceShareToken || dto.attributionSource === 'work_share')
              ? 'work_share'
              : dto.sourceWorkId
              ? 'work_detail'
              : this.normalizeAttributionSource(dto.attributionSource),
            campaign: sourcePromotion ? 'work_share_promotion' : null,
            content: sourcePromotion ? sourcePromotion.title : null,
          },
        });

        const previewContent = isCustom
          ? dto.customTitle || '自定义美甲需求'
          : serviceLines.length > 0
            ? serviceLines.map((line) => line.nameSnapshot).join('、')
            : '到店/上门预约';
        const preview = quoteOverride
          ? `客户已同意报价并完成预约（报价单 ${quoteOverride.quoteNo}）· ${dto.serviceType}`
          : `新的预约申请：${previewContent} · ${dto.serviceType}`;
        const conversation = await tx.conversation.upsert({
          where: {
            clientId_techId: {
              clientId: clientUserId,
              techId: dto.techId,
            },
          },
          update: {
            lastMessage: preview,
            lastMessageAt: new Date(),
          },
          create: {
            clientId: clientUserId,
            techId: dto.techId,
            lastMessage: preview,
            lastMessageAt: new Date(),
          },
        });

        await tx.message.create({
          data: {
            conversationId: conversation.id,
            senderType: 'client',
            senderId: clientUserId,
            receiverType: 'technician',
            receiverId: dto.techId,
            messageType: quoteOverride ? 'quote' : 'order',
            content: preview,
            relatedType: 'order',
            relatedId: createdOrder.id,
          },
        });

        if (!quoteOverride) await this.wechatSubscribe?.enqueueBookingEvent(tx, createdOrder, 'technician_new');
        return createdOrder;
      });
    let order: any;
    try {
      order = this.bookingMutex ? await this.bookingMutex.runExclusive(dto.techId, createOrder) : await createOrder();
    } catch (error) {
      if (
        dto.applicationKey &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existing = await this.prisma.order.findUnique({
          where: { applicationKey: dto.applicationKey },
          include: this.orderInclude(),
        });
        if (existing?.clientUserId === clientUserId)
          return this.mapOrder(existing);
      }
      throwIfBookingSlotConflict(error);
    }

    // 推送新预约给技师（best-effort，不阻塞主流程）
    void this.push.sendToTechnician(dto.techId, {
      title: '新的预约申请',
      body: `${client.nickname || client.phone || '客户'} · ${dto.serviceType}`,
      data: { type: 'order', orderId: String(order.id) },
    });

    this.chatGateway.broadcastBookingChanged?.(order);
    return this.mapOrder(order);
  }

  private normalizeAttributionSource(source?: string) {
    const normalized = String(source || 'direct')
      .trim()
      .toLowerCase();
    return /^[a-z0-9_-]{1,32}$/.test(normalized) ? normalized : 'direct';
  }

  private async ensureStructuredServices(
    technicianId: number,
    legacyRaw: string | null,
  ) {
    if (
      await this.prisma.service.count({
        where: { technicianId, archivedAt: null },
      })
    ) {
      return;
    }
    const legacy = legacyRaw
      ? JSON.parse(legacyRaw)
      : buildDefaultServiceItems();
    for (const [index, item] of legacy.entries()) {
      if (
        !item?.id ||
        !item?.name ||
        item.isActive === false ||
        !Number.isFinite(Number(item.price)) ||
        !Number.isFinite(Number(item.durationMinutes)) ||
        Number(item.durationMinutes) < 1
      )
        continue;
      await this.prisma.service.create({
        data: {
          technicianId,
          publicId: String(item.id),
          name: String(item.name).trim(),
          description: item.description?.trim() || null,
          category: item.category || 'other',
          durationMinutes: Number(item.durationMinutes),
          priceType: 'fixed',
          priceMinFen: Math.round(Number(item.price) * 100),
          priceMaxFen: Math.round(Number(item.price) * 100),
          isBookable: true,
          sortOrder: Number(item.sortOrder) || index + 1,
        },
      });
    }
  }

  async createFromDesign(clientUserId: number, dto: CreateOrderFromDesignDto) {
    assertLaunchShopService(dto.serviceType);
    if (!isLaunchTechnician(dto.techId)) {
      throw new NotFoundException('该美甲师暂未开放预约');
    }
    if (dto.applicationKey) {
      const existing = await this.prisma.order.findUnique({
        where: { applicationKey: dto.applicationKey },
        include: this.orderInclude(),
      });
      if (existing) {
        if (existing.clientUserId !== clientUserId) {
          throw new BadRequestException('预约申请标识已被使用');
        }
        return this.mapOrder(existing);
      }
    }
    const design = await this.prisma.clientDesignRequest.findFirst({
      where: {
        id: dto.designId,
        clientId: clientUserId,
      },
      include: {
        technician: true,
      },
    });

    if (!design) {
      throw new NotFoundException('设计不存在');
    }

    if (design.status !== 'accepted') {
      throw new BadRequestException('设计未接受报价，无法创建预约');
    }

    const binding = await this.prisma.clientTechBinding.findFirst({
      where: {
        clientId: clientUserId,
        techId: dto.techId,
        status: 'active',
      },
    });

    if (!binding) {
      throw new NotFoundException('您未绑定该美甲师');
    }

    if (design.technician.status !== 'active') {
      throw new BadRequestException('该美甲师当前未开启接单');
    }
    if (this.subscriptions) {
      await this.subscriptions.assertCanCreateBooking(dto.techId);
      await this.subscriptions.assertCanActivateCustomer(
        dto.techId,
        clientUserId,
      );
    }

    if (!design.technician.homeService && !design.technician.shopService) {
      throw new BadRequestException(
        '美甲师未开启美甲服务，请联系美甲师开启服务',
      );
    }

    if (dto.serviceType === '上门美甲' && !design.technician.homeService) {
      throw new BadRequestException('该美甲师暂未开启上门美甲服务');
    }

    if (dto.serviceType === '到店美甲' && !design.technician.shopService) {
      throw new BadRequestException('该美甲师暂未开启到店美甲服务');
    }

    const client = await this.prisma.clientUser.findUnique({
      where: { id: clientUserId },
    });

    if (!client) {
      throw new NotFoundException('客户不存在');
    }

    let addressId: number | null = null;
    let orderAddress: string;

    if (dto.serviceType === '到店美甲' && dto.shopAddress) {
      const technicianShopAddresses = this.normalizeShopAddresses(
        design.technician.shopAddresses,
      );
      const matchedShopAddress = technicianShopAddresses.find(
        (item) => item.name === dto.shopAddress?.name,
      );

      if (!matchedShopAddress) {
        throw new BadRequestException('请选择有效的店铺地址');
      }

      this.assertShopOrderAvailability(
        matchedShopAddress,
        dto.serviceDate,
        dto.startTime,
        DEFAULT_BOOKING_DURATION_MINUTES,
      );

      orderAddress = [
        matchedShopAddress.province,
        matchedShopAddress.city,
        matchedShopAddress.district,
        matchedShopAddress.detailAddress,
        matchedShopAddress.doorInfo,
      ]
        .filter(Boolean)
        .join(' ');
    } else if (dto.serviceType === '上门美甲' && dto.addressId) {
      const address = await this.prisma.clientAddress.findFirst({
        where: {
          id: dto.addressId,
          clientId: clientUserId,
        },
      });

      if (!address) {
        throw new NotFoundException('地址不存在');
      }


      addressId = address.id;
      orderAddress = this.formatAddress(address);
    } else {
      throw new BadRequestException('请提供有效的地址信息');
    }

    const homeQuote = dto.serviceType === '上门美甲' ? await this.quoteHomeService(clientUserId, dto.techId, dto.addressId || 0) : null;
    if (homeQuote) assertHomeService(design.technician, dto.serviceDate, dto.startTime, DEFAULT_BOOKING_DURATION_MINUTES);
    const customerName = client.nickname || client.phone;
    assertWithinServiceSchedule(
      design.technician.serviceSchedule,
      dto.serviceDate,
      dto.startTime,
      DEFAULT_BOOKING_DURATION_MINUTES,
    );
    const startTime = this.buildStartTime(dto.serviceDate, dto.startTime);
    const endTime = new Date(startTime.getTime() + 120 * 60 * 1000);
    const serviceBlockEndTime = new Date(
      startTime.getTime() + DEFAULT_BOOKING_DURATION_MINUTES * 60000,
    );

    const createOrder = () =>
      this.prisma.$transaction(async (tx) => {
        await assertBookingAccountState(tx, dto.techId, clientUserId);
        const preparedSlot = this.bookingDays
          ? await this.bookingDays.prepareSlot(
              tx,
              dto.techId,
              dto.serviceDate,
              serviceBlockEndTime,
            )
          : null;
        const blockEndTime = preparedSlot ? preparedSlot.blockEndTime : serviceBlockEndTime;
        await this.assertNoBlockedConflict(
          tx,
          dto.techId,
          startTime,
          blockEndTime,
          undefined,
          preparedSlot?.slotCapacity,
        );
        const customer = await tx.customer.upsert({
          where: {
            technicianId_clientUserId: {
              technicianId: dto.techId,
              clientUserId,
            },
          },
          update: {
            ...(orderAddress ? { address: orderAddress } : {}),
            archivedAt: null,
          },
          create: {
            technicianId: dto.techId,
            clientUserId,
            name: customerName,
            phone: client.phone,
            address: orderAddress,
            sourceType: 'booking',
          },
        });

        await tx.clientDesignRequest.update({
          where: { id: dto.designId },
          data: { status: 'converted' },
        });

        const createdOrder = await tx.order.create({
          data: {
            orderNo: this.generateOrderNo(),
            technicianId: dto.techId,
            customerId: customer.id,
            clientUserId,
            designRequestId: design.id,
            addressId,
            startTime,
            endTime,
            address: orderAddress,
            serviceType: dto.serviceType,
            homeServiceFeeFen:homeQuote?.feeFen || 0, homeServiceDistanceKm:homeQuote?.distanceKm ?? null,
            applicationKey: dto.applicationKey ?? null,
            bookingPhase: 'application',
            expectedDate: startTime,
            expectedTimeSlot: dto.startTime,
            confirmedStartTime: null,
            confirmedEndTime: null,
            quotePrice: design.quotePrice ?? 0,
            status: 'pending_quote',
            source: 'client_webapp',
          },
          include: this.orderInclude(),
        });

        await tx.blockedTimeSlot.create({
          data: {
            techId: dto.techId,
            orderId: createdOrder.id,
            startTime,
            endTime: blockEndTime,
            reason: 'booking',
          },
        });

        await this.wechatSubscribe?.enqueueBookingEvent(tx, createdOrder, 'technician_new');
        return createdOrder;
      });
    let order: any;
    try {
      order = this.bookingMutex ? await this.bookingMutex.runExclusive(dto.techId, createOrder) : await createOrder();
    } catch (error) {
      if (
        dto.applicationKey &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existing = await this.prisma.order.findUnique({
          where: { applicationKey: dto.applicationKey },
          include: this.orderInclude(),
        });
        if (existing?.clientUserId === clientUserId)
          return this.mapOrder(existing);
      }
      throwIfBookingSlotConflict(error);
    }

    // 推送新预约给技师（best-effort，不阻塞主流程）
    void this.push.sendToTechnician(dto.techId, {
      title: '新的预约申请',
      body: `${client.nickname || client.phone || '客户'} · ${dto.serviceType}`,
      data: { type: 'order', orderId: String(order.id) },
    });

    this.chatGateway.broadcastBookingChanged?.(order);
    return this.mapOrder(order);
  }

  async findAll(clientUserId: number) {
    const orders = await this.prisma.order.findMany({
      where: { clientUserId },
      orderBy: [{ startTime: 'desc' }, { createdAt: 'desc' }],
      include: this.orderInclude(),
    });

    return orders.map((order) => this.mapOrder(order));
  }

  async findOne(clientUserId: number, id: number) {
    const order = await this.prisma.order.findFirst({
      where: {
        id,
        clientUserId,
      },
      include: this.orderInclude(),
    });

    if (!order) {
      throw new NotFoundException('订单不存在');
    }

    return this.mapOrder(order);
  }

  async saveReview(
    clientUserId: number,
    orderId: number,
    dto: ServiceReviewDto,
  ) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, clientUserId },
      select: { id: true, status: true, technicianId: true },
    });
    if (!order) throw new NotFoundException('订单不存在');
    if (order.status !== 'completed')
      throw new BadRequestException('服务完成后才能评价');

    const { review, message, conversation } = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.serviceReview.findUnique({
        where: { orderId },
      });
      const authorizedAt = dto.photoUseAuthorized
        ? existing?.photoUseAuthorizedAt || new Date()
        : null;
      const review = await tx.serviceReview.upsert({
        where: { orderId },
        create: {
          orderId,
          clientUserId,
          technicianId: order.technicianId,
          rating: dto.rating,
          content: dto.content?.trim() || null,
          photos: dto.photos.length
            ? JSON.stringify(dto.photos.slice(0, 6))
            : null,
          photoUseAuthorized: dto.photoUseAuthorized,
          photoUseAuthorizedAt: authorizedAt,
        },
        update: {
          rating: dto.rating,
          content: dto.content?.trim() || null,
          photos: dto.photos.length
            ? JSON.stringify(dto.photos.slice(0, 6))
            : null,
          photoUseAuthorized: dto.photoUseAuthorized,
          photoUseAuthorizedAt: authorizedAt,
        },
      });
      const changed = !existing || existing.rating !== review.rating
        || existing.content !== review.content || existing.photos !== review.photos;
      if (!changed) return { review, message: null, conversation: null };
      const content = `客户${existing ? '更新了' : '提交了'}服务评价：${review.rating}分，点击查看评价详情`;
      const conversation = await tx.conversation.upsert({
        where: { clientId_techId: { clientId: clientUserId, techId: order.technicianId } },
        create: { clientId: clientUserId, techId: order.technicianId, lastMessage: content, lastMessageAt: new Date() },
        update: { lastMessage: content, lastMessageAt: new Date() },
      });
      const message = await tx.message.create({ data: {
        conversationId: conversation.id,
        senderType: 'client', senderId: clientUserId,
        receiverType: 'technician', receiverId: order.technicianId,
        messageType: 'system', content, relatedType: 'service_review', relatedId: orderId,
      } });
      return { review, message, conversation };
    });
    if (message && conversation) {
      try {
        this.chatGateway.server.to(`conversation:${conversation.id}`).emit('message:new', { message, conversation });
      } catch (error) {
        console.error('[ClientOrdersService] 评价提醒实时推送失败，系统消息已保存');
      }
    }
    return this.mapReview(review);
  }

  async saveClientPhotos(
    clientUserId: number,
    orderId: number,
    photos: string[],
  ) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, clientUserId },
      select: { id: true, status: true },
    });
    if (!order) throw new NotFoundException('订单不存在');
    if (order.status !== 'completed') {
      throw new BadRequestException('服务完成后才能添加美甲记录照片');
    }
    const normalized = Array.from(
      new Set(photos.map((photo) => photo.trim()).filter(Boolean)),
    ).slice(0, 9);
    await this.prisma.order.update({
      where: { id: orderId },
      data: {
        clientPhotos: normalized.length ? JSON.stringify(normalized) : null,
      },
    });
    return { orderId, photos: normalized };
  }

  async saveClientRecordNote(
    clientUserId: number,
    orderId: number,
    note?: string,
  ) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, clientUserId },
      select: { id: true, status: true },
    });
    if (!order) throw new NotFoundException('订单不存在');
    if (order.status !== 'completed') {
      throw new BadRequestException('服务完成后才能编辑美甲记录备注');
    }
    const normalized = note?.trim().slice(0, 300) || null;
    await this.prisma.order.update({
      where: { id: orderId },
      data: { clientRecordNote: normalized },
    });
    return { orderId, note: normalized };
  }

  async findTrips(clientUserId: number) {
    const orders = await this.prisma.order.findMany({
      where: {
        clientUserId,
        status: { in: ['pending_home', 'pending_shop', 'in_progress'] },
      },
      orderBy: { startTime: 'asc' },
      include: this.orderInclude(),
    });

    return orders.map((order) => this.mapOrder(order));
  }

  async update(clientUserId: number, id: number, dto: UpdateClientOrderDto) {
    const order = await this.prisma.order.findFirst({
      where: {
        id,
        clientUserId,
      },
      include: this.orderInclude(),
    });

    if (!order) {
      throw new NotFoundException('订单不存在');
    }

    if (order.quoteVersion > 0 && ['pending_quote', 'pending_confirm', 'pending_agree'].includes(order.status)) throw new BadRequestException('请联系美甲师在确认方案中调整预约时间');
    if (order.quickBooking && (!order.totalDurationMinutes || order.status === 'pending_agree')) throw new BadRequestException('请联系美甲师沟通调整时间或报价');
    if (!this.canUpdateOrder(order)) {
      throw new BadRequestException('当前订单状态不支持修改');
    }

    const startTime = this.buildStartTime(dto.serviceDate, dto.startTime);
    if (Number.isNaN(startTime.getTime())) {
      throw new BadRequestException('预约时间无效');
    }
    const previousDuration =
      new Date(order.endTime).getTime() - new Date(order.startTime).getTime();
    const durationMinutes =
      previousDuration > 0 ? Math.ceil(previousDuration / 60000) : 120;
    assertWithinServiceSchedule(
      order.technician?.serviceSchedule ?? null,
      dto.serviceDate,
      dto.startTime,
      durationMinutes,
    );

    const isShopOrder = ['shop', '到店美甲'].includes(order.serviceType || '');
    let orderAddress = order.address || '';
    let homeServiceDistanceKm = order.homeServiceDistanceKm;
    let addressId = order.addressId;
    if (isShopOrder) {
      const shops = this.normalizeShopAddresses(order.technician?.shopAddresses);
      const normalizedAddress = orderAddress.replace(/\s+/g, '');
      const matchedShop = shops.find((shop) => {
        const fullAddress = [
          shop.province,
          shop.city,
          shop.district,
          shop.detailAddress,
          shop.doorInfo,
        ]
          .filter(Boolean)
          .join('')
          .replace(/\s+/g, '');
        return (
          fullAddress === normalizedAddress ||
          (shop.detailAddress &&
            normalizedAddress.includes(shop.detailAddress.replace(/\s+/g, '')))
        );
      });
      if (!matchedShop) {
        throw new BadRequestException('原预约门店已失效，请重新选择门店');
      }
      this.assertShopOrderAvailability(
        matchedShop,
        dto.serviceDate,
        dto.startTime,
        durationMinutes,
      );
    } else {
      if (!dto.addressId) throw new BadRequestException('请选择上门服务地址');
      const address = await this.prisma.clientAddress.findFirst({
        where: { id: dto.addressId, clientId: clientUserId },
      });
      if (!address) throw new NotFoundException('地址不存在');
      assertHomeService(order.technician, dto.serviceDate, dto.startTime, durationMinutes);
      const fee = homeServiceQuote(order.technician.homeServiceSettings, address);
      if (fee.feeFen !== (order.homeServiceFeeFen || 0)) throw new BadRequestException('新地址的上门费发生变化，请联系美甲师调整报价或重新预约');
      homeServiceDistanceKm = fee.distanceKm;
      addressId = address.id;
      orderAddress = this.formatAddress(address);
    }
    const endTime =
      previousDuration > 0
        ? new Date(startTime.getTime() + previousDuration)
        : new Date(startTime);
    const serviceBlockEnd =
      previousDuration > 0
        ? endTime
        : new Date(
            startTime.getTime() + DEFAULT_BOOKING_DURATION_MINUTES * 60000,
          );
    const updatedOrder = await this.prisma.$transaction(async (tx) => {
      const preparedSlot = this.bookingDays
        ? await this.bookingDays.prepareSlot(
            tx,
            order.technicianId,
            dto.serviceDate,
            serviceBlockEnd,
            id,
            businessDate(order.startTime) === dto.serviceDate,
          )
        : null;
      const blockEnd = preparedSlot ? preparedSlot.blockEndTime : serviceBlockEnd;
      await this.assertNoBlockedConflict(
        tx,
        order.technicianId,
        startTime,
        blockEnd,
        id,
        preparedSlot?.slotCapacity,
      );

      const updated = await tx.order.update({
        where: { id },
        data: {
          addressId,
          startTime,
          endTime,
          address: orderAddress,
          homeServiceDistanceKm,
          reminderDaySent: false,
          reminderHourSent: false,
        },
        include: this.orderInclude(),
      });
      await tx.orderReminder.updateMany({
        where: { orderId: id },
        data: {
          status: 'pending',
          attempts: 0,
          sentAt: null,
          cancelledAt: null,
          lastError: null,
        },
      });

      await tx.blockedTimeSlot.deleteMany({ where: { orderId: id } });
      await tx.blockedTimeSlot.create({
        data: {
          techId: order.technicianId,
          orderId: id,
          startTime,
          endTime: blockEnd,
          reason: 'booking',
        },
      });

      await this.wechatSubscribe?.enqueueBookingStatusEvent(tx, updated, 'technician', '已改期', '客户修改了预约时间，请及时查看');
      return updated;
    });

    this.chatGateway.broadcastBookingChanged?.(updatedOrder);
    return this.mapOrder(updatedOrder);
  }

  async agree(clientUserId: number, id: number, fundAmount: number = 0, quoteVersion?: number) {
    if (isMiniProgramLaunchMode() && fundAmount > 0) {
      throw new BadRequestException('小程序首期不支持美甲基金抵扣');
    }
    const order = await this.prisma.order.findFirst({
      where: {
        id,
        clientUserId,
      },
      include: this.orderInclude(),
    });

    if (!order) {
      throw new NotFoundException('订单不存在');
    }

    if (order.quoteVersion > 0) {
      if (!this.orders || !Number.isInteger(quoteVersion) || quoteVersion !== order.quoteVersion) throw new BadRequestException('报价已更新，请刷新并确认最新方案');
      if (fundAmount) throw new BadRequestException('请按当前最终报价确认');
      const confirmed = await this.orders.confirm(id, undefined, undefined, undefined, { clientUserId, quoteVersion });
      this.chatGateway.broadcastBookingChanged?.(confirmed);
      return this.findOne(clientUserId, id);
    }

    // pending_agree：客户对美甲师报价的同意；
    // pending_client_confirm：美甲师直接发起预约后，客户对该预约的确认。
    if (
      order.status !== 'pending_agree' &&
      order.status !== 'pending_client_confirm'
    ) {
      throw new BadRequestException('当前订单状态不支持确认报价');
    }

    let systemMessage: any = null;
    let conversationId: number | null = null;
    const nextStatus = order.serviceType === '上门美甲' ? 'pending_home' : 'pending_shop';

    const updatedOrder = await this.prisma.$transaction(async (tx) => {
      const durationMinutes = Math.max(
        1,
        order.totalDurationMinutes || DEFAULT_BOOKING_DURATION_MINUTES,
      );
      const blockEndTime = new Date(
        new Date(order.startTime).getTime() + durationMinutes * 60000,
      );
      const preparedSlot = this.bookingDays
        ? await this.bookingDays.prepareSlot(
            tx,
            order.technicianId,
            businessDate(order.startTime),
            blockEndTime,
            id,
            true,
            'client',
          )
        : null;
      const effectiveBlockEnd = preparedSlot ? preparedSlot.blockEndTime : blockEndTime;
      await this.assertNoBlockedConflict(
        tx,
        order.technicianId,
        new Date(order.startTime),
        effectiveBlockEnd,
        id,
        preparedSlot?.slotCapacity,
      );
      if (order.quickBooking) {
        if (!order.totalDurationMinutes || order.startTime <= new Date()) throw new BadRequestException('预约时间已失效，请联系美甲师重新安排');
        const claimed = await tx.order.updateMany({ where: { id, clientUserId, status: order.status, updatedAt: order.updatedAt }, data: { status: nextStatus } });
        if (!claimed.count) throw new BadRequestException('预约已更新，请刷新后确认最新安排');
      }
      if (this.rewardFunds && !isMiniProgramLaunchMode()) {
        await this.rewardFunds.redeemForOrder(tx, {
          orderId: id,
          technicianId: order.technicianId,
          clientUserId,
          quotePrice: order.quotePrice ?? 0,
          amount: fundAmount,
        });
      } else if (fundAmount > 0) {
        throw new BadRequestException('美甲基金服务暂不可用');
      }
      const updated = await tx.order.update({
        where: { id },
        data: {
          status: nextStatus,
          bookingPhase: 'booking',
          confirmedAt: new Date(),
          confirmedStartTime: order.startTime,
          confirmedEndTime: order.endTime,
          fundDiscountAmount: fundAmount,
        },
        include: this.orderInclude(),
      });

      await tx.blockedTimeSlot.deleteMany({ where: { orderId: id } });
      await tx.blockedTimeSlot.create({
        data: {
          techId: order.technicianId,
          orderId: id,
          startTime: order.startTime,
          endTime: effectiveBlockEnd,
          reason: 'booking',
        },
      });

      const preview = '客户已确认报价，预约已生效～';
      const conversation = await tx.conversation.upsert({
        where: {
          clientId_techId: {
            clientId: clientUserId,
            techId: order.technicianId,
          },
        },
        update: { lastMessage: preview, lastMessageAt: new Date() },
        create: {
          clientId: clientUserId,
          techId: order.technicianId,
          lastMessage: preview,
          lastMessageAt: new Date(),
        },
      });

      conversationId = conversation.id;

      systemMessage = await tx.message.create({
        data: {
          conversationId: conversation.id,
          senderType: 'client',
          senderId: clientUserId,
          receiverType: 'technician',
          receiverId: order.technicianId,
          messageType: 'system',
          content: preview,
          relatedType: 'order',
          relatedId: order.id,
        },
      });

      await this.wechatSubscribe?.enqueueBookingStatusEvent(tx, updated, 'technician', '已确认', '客户已确认预约方案，请及时查看');
      return updated;
    });

    if (systemMessage && conversationId) {
      try {
        const updatedConversation = await this.prisma.conversation.findUnique({
          where: { id: conversationId },
        });
        this.chatGateway.server
          .to(`conversation:${String(conversationId)}`)
          .emit('message:new', {
            message: systemMessage,
            conversation: updatedConversation,
          });
      } catch (e) {
        console.error(
          '[ClientOrdersService] Failed to push notification via WebSocket:',
          e,
        );
      }
    }

    this.chatGateway.broadcastBookingChanged?.(updatedOrder);
    return this.mapOrder(updatedOrder);
  }

  async rejectQuote(clientUserId: number, id: number, reason: string, quoteVersion?: number) {
    const order = await this.prisma.order.findFirst({
      where: {
        id,
        clientUserId,
      },
      include: this.orderInclude(),
    });

    if (!order) {
      throw new NotFoundException('订单不存在');
    }

    if (order.status !== 'pending_agree') {
      throw new BadRequestException('当前订单状态不支持拒绝报价');
    }

    if (order.quoteVersion > 0 && quoteVersion !== order.quoteVersion) throw new BadRequestException('预约方案已更新，请刷新后重试');

    let systemMessage: any = null;
    let conversationId: number | null = null;

    const updatedOrder = await this.prisma.$transaction(async (tx) => {
      if (order.quoteVersion > 0) {
        const changed = await tx.order.updateMany({ where: { id, clientUserId, status: 'pending_agree', quoteVersion, updatedAt: order.updatedAt }, data: { status: 'pending_quote' } });
        if (changed.count !== 1) throw new BadRequestException('预约方案已更新，请刷新后重试');
      }
      if (order.quickBooking && !order.quoteVersion) {
        const changed = await tx.order.updateMany({ where: { id, clientUserId, status: 'pending_agree', updatedAt: order.updatedAt }, data: { status: 'pending_quote' } });
        if (!changed.count) throw new BadRequestException('预约已更新，请刷新后重试');
        const fallbackEnd = new Date(
          new Date(order.startTime).getTime() +
            DEFAULT_BOOKING_DURATION_MINUTES * 60000,
        );
        const blockEndTime = this.bookingDays
          ? (await this.bookingDays.prepareSlot(
              tx,
              order.technicianId,
              businessDate(order.startTime),
              fallbackEnd,
              id,
              true,
            )).blockEndTime
          : fallbackEnd;
        await tx.blockedTimeSlot.deleteMany({ where: { orderId: id } });
        await tx.blockedTimeSlot.create({
          data: {
            techId: order.technicianId,
            orderId: id,
            startTime: order.startTime,
            endTime: blockEndTime,
            reason: 'booking',
          },
        });
        await tx.orderServiceLine.deleteMany({ where: { orderId: id } });
      }
      const updated = await tx.order.update({
        where: { id },
        data: {
          ...(order.quickBooking && !order.quoteVersion ? { totalDurationMinutes: 0, endTime: order.startTime, finalPriceFen: null, serviceSubtotalFen: 0, discountAmountFen: 0 } : {}),
          status: 'pending_quote',
          quotePrice: order.quoteVersion ? order.quotePrice : order.quickBooking ? null : 0,
          quoteRemark: null,
          quotedAt: null,
        },
        include: this.orderInclude(),
      });

      const preview = `客户拒绝了报价：${reason}`;
      const conversation = await tx.conversation.upsert({
        where: {
          clientId_techId: {
            clientId: clientUserId,
            techId: order.technicianId,
          },
        },
        update: { lastMessage: preview, lastMessageAt: new Date() },
        create: {
          clientId: clientUserId,
          techId: order.technicianId,
          lastMessage: preview,
          lastMessageAt: new Date(),
        },
      });

      conversationId = conversation.id;

      systemMessage = await tx.message.create({
        data: {
          conversationId: conversation.id,
          senderType: 'client',
          senderId: clientUserId,
          receiverType: 'technician',
          receiverId: order.technicianId,
          messageType: 'system',
          content: preview,
          relatedType: 'order',
          relatedId: order.id,
        },
      });

      await this.wechatSubscribe?.enqueueBookingStatusEvent(tx, updated, 'technician', '已拒绝', '客户拒绝了报价，请重新处理');
      return updated;
    });

    if (systemMessage && conversationId) {
      try {
        const updatedConversation = await this.prisma.conversation.findUnique({
          where: { id: conversationId },
        });
        this.chatGateway.server
          .to(`conversation:${String(conversationId)}`)
          .emit('message:new', {
            message: systemMessage,
            conversation: updatedConversation,
          });
      } catch (e) {
        console.error(
          '[ClientOrdersService] Failed to push notification via WebSocket:',
          e,
        );
      }
    }

    this.chatGateway.broadcastBookingChanged?.(updatedOrder);
    return this.mapOrder(updatedOrder);
  }

  async updateStatus(
    clientUserId: number,
    id: number,
    status: 'completed' | 'cancelled',
  ) {
    const order = await this.prisma.order.findFirst({
      where: {
        id,
        clientUserId,
      },
      include: this.orderInclude(),
    });

    if (!order) {
      throw new NotFoundException('订单不存在');
    }

    if (status === 'completed') {
      if (order.status !== 'in_progress') {
        throw new BadRequestException('当前订单状态不支持完成');
      }
      if (order.paymentStatus !== 'paid') {
        throw new BadRequestException('请先支付剩余尾款');
      }

      const revenueExists = await this.prisma.revenue.findUnique({
        where: { orderId: id },
      });

      if (revenueExists) {
        throw new BadRequestException('该订单已完成，无需重复处理');
      }

      const updatedOrder = await this.prisma.$transaction(async (tx) => {
        const claimed = await tx.order.updateMany({
          where: { id, clientUserId, status: 'in_progress' },
          data: { status: 'completed' },
        });
        if (claimed.count !== 1) {
          throw new BadRequestException('该订单已完成，无需重复处理');
        }

        await tx.order.update({
          where: { id },
          data: {
            completedAt: new Date(),
          },
        });

        const accounting = revenueSnapshot(order);
        await tx.revenue.create({
          data: {
            revenueNo: this.generateRevenueNo(),
            orderId: id,
            technicianId: order.technicianId,
            customerId: order.customerId,
            amount: accounting.amount,
            recognizedAt: new Date(),
            status: accounting.status,
          },
        });

        if (this.referralQualification) {
          await this.referralQualification.qualifyCompletedOrder(tx, order);
        }

        return tx.order.findUniqueOrThrow({
          where: { id },
          include: this.orderInclude(),
        });
      });

      this.chatGateway.broadcastBookingChanged?.(updatedOrder);
      return this.mapOrder(updatedOrder);
    }

    const cancellableStatuses = [
      'pending_quote',
      'pending_agree',
      'pending_confirm',
      'pending_client_confirm',
      'pending_home',
      'pending_shop',
    ];
    if (!cancellableStatuses.includes(order.status)) {
      throw new BadRequestException('当前订单状态不支持取消');
    }

    const updatedOrder = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.order.updateMany({
        where: { id, clientUserId, status: { in: cancellableStatuses } },
        data: { status: 'cancelled', tradeStatus: 'cancelled' },
      });
      if (claimed.count !== 1) {
        throw new BadRequestException('该订单已取消，无需重复处理');
      }
      await tx.paymentOrder.updateMany({
        where: {
          orderId: id,
          status: { in: ['created', 'pending', 'channel_pending'] },
        },
        data: { status: 'closed', closedAt: new Date() },
      });
      await tx.bookingTradeOrder.updateMany({
        where: { bookingId: id, status: { not: 'cancelled' } },
        data: { status: 'cancelled', cancelledAt: new Date() },
      });
      await tx.orderReminder.updateMany({
        where: { orderId: id, status: { not: 'sent' } },
        data: { status: 'cancelled', cancelledAt: new Date() },
      });

      // Release blocked time slot
      await tx.blockedTimeSlot.deleteMany({
        where: { orderId: id },
      });

      if (this.rewardFunds) {
        await this.rewardFunds.reverseOrderRedemption(tx, id);
      }

      const updated = await tx.order.update({
        where: { id },
        data: {
          cancelledAt: new Date(),
        },
        include: this.orderInclude(),
      });
      await this.wechatSubscribe?.enqueueBookingStatusEvent(tx, updated, 'technician', '已取消', '客户取消了预约，请及时查看');
      return updated;
    });

    this.chatGateway.broadcastBookingChanged?.(updatedOrder);
    return this.mapOrder(updatedOrder);
  }

  // 重新发起已过期预约：仅重选预约时间，其余信息保留，恢复过期前状态。
  async reinitiate(
    clientUserId: number,
    id: number,
    dto: { serviceDate: string; startTime: string },
  ) {
    const order = await this.prisma.order.findFirst({
      where: { id, clientUserId },
      include: this.orderInclude(),
    });

    if (!order) {
      throw new NotFoundException('订单不存在');
    }

    if (order.status !== 'expired') {
      throw new BadRequestException('仅已过期的预约可重新发起');
    }

    if (order.quickBooking && !order.totalDurationMinutes) throw new BadRequestException('请重新发起预约申请，由美甲师确认时长');
    const startTime = this.buildStartTime(dto.serviceDate, dto.startTime);
    if (Number.isNaN(startTime.getTime())) {
      throw new BadRequestException('预约时间无效');
    }
    if (startTime.getTime() <= Date.now()) {
      throw new BadRequestException('请选择将来的预约时间');
    }

    const prevDuration =
      new Date(order.endTime).getTime() - new Date(order.startTime).getTime();
    assertWithinServiceSchedule(
      order.technician?.serviceSchedule ?? null,
      dto.serviceDate,
      dto.startTime,
      prevDuration > 0 ? Math.ceil(prevDuration / 60000) : 120,
    );
    const endTime =
      prevDuration > 0
        ? new Date(startTime.getTime() + prevDuration)
        : startTime;
    const serviceBlockEnd =
      prevDuration > 0
        ? endTime
        : new Date(
            startTime.getTime() + DEFAULT_BOOKING_DURATION_MINUTES * 60000,
          );

    const restoreStatus = order.expiredFromStatus ?? 'pending_quote';

    const updatedOrder = await this.prisma.$transaction(async (tx) => {
      const preparedSlot = this.bookingDays
        ? await this.bookingDays.prepareSlot(
            tx,
            order.technicianId,
            dto.serviceDate,
            serviceBlockEnd,
            id,
          )
        : null;
      const blockEnd = preparedSlot ? preparedSlot.blockEndTime : serviceBlockEnd;
      await this.assertNoBlockedConflict(
        tx,
        order.technicianId,
        startTime,
        blockEnd,
        id,
        preparedSlot?.slotCapacity,
      );

      const updated = await tx.order.update({
        where: { id },
        data: {
          status: restoreStatus,
          startTime,
          endTime,
          expiredAt: null,
          expiredFromStatus: null,
          reminderDaySent: false,
          reminderHourSent: false,
        },
        include: this.orderInclude(),
      });
      await tx.orderReminder.updateMany({
        where: { orderId: id },
        data: {
          status: 'pending',
          attempts: 0,
          sentAt: null,
          cancelledAt: null,
          lastError: null,
        },
      });

      await tx.blockedTimeSlot.deleteMany({ where: { orderId: id } });
      await tx.blockedTimeSlot.create({
        data: {
          techId: order.technicianId,
          orderId: id,
          startTime,
          endTime: blockEnd,
          reason: 'booking',
        },
      });

      return updated;
    });

    // 客户重新发起：仅通知美甲师，不通知操作者本人（客户）
    void this.push.sendToTechnician(order.technicianId, {
      title: '预约重新发起',
      body: '客户重新发起了一个预约，请查看～',
      data: { type: 'order', orderId: String(order.id) },
    });

    try {
      const preview = '客户重新发起了预约，请查看～';
      const conversation = await this.prisma.conversation.upsert({
        where: {
          clientId_techId: {
            clientId: clientUserId,
            techId: order.technicianId,
          },
        },
        update: { lastMessage: preview, lastMessageAt: new Date() },
        create: {
          clientId: clientUserId,
          techId: order.technicianId,
          lastMessage: preview,
          lastMessageAt: new Date(),
        },
      });
      const message = await this.prisma.message.create({
        data: {
          conversationId: conversation.id,
          senderType: 'client',
          senderId: clientUserId,
          receiverType: 'technician',
          receiverId: order.technicianId,
          messageType: 'system',
          content: preview,
          relatedType: 'order',
          relatedId: order.id,
        },
      });
      const updatedConversation = await this.prisma.conversation.findUnique({
        where: { id: conversation.id },
      });
      this.chatGateway.server
        .to(`conversation:${String(conversation.id)}`)
        .emit('message:new', { message, conversation: updatedConversation });
    } catch (e) {
      console.error(
        '[ClientOrdersService] Failed to push reinitiate notification:',
        e,
      );
    }

    this.chatGateway.broadcastBookingChanged?.(updatedOrder);
    return this.mapOrder(updatedOrder);
  }

  private orderInclude() {
    return {
      technician: {
        select: {
          id: true,
          name: true,
          phone: true,
          avatarUrl: true,
          socialMedia: true,
          shopAddresses: true,
          homeServiceSettings:true,
          serviceSchedule: true,
        },
      },
      clientUser: { select: { id: true, nickname: true, phone: true } },
      customer: { select: { id: true, phone: true } },
      clientAddress: {
        select: {
          id: true,
          contactName: true,
          contactPhone: true,
          province: true,
          city: true,
          district: true,
          detailAddress: true,
          doorInfo: true,
        },
      },
      review: true,
      tradeOrder: true,
      sourceWork: {
        select: {
          id: true,
          title: true,
          coverUrl: true,
          serviceSubtotalFen: true,
          standardPriceFen: true,
          totalDurationMinutes: true,
        },
      },
      intentWorks: {
        orderBy: { sortOrder: 'asc' as const },
        select: {
          work: {
            select: { id: true, title: true, coverUrl: true },
          },
        },
      },
      promotion: true,
      serviceLines: { orderBy: { sortOrder: 'asc' as const } },
    };
  }

  private mapOrder(order: any) {
    const matchedShopAddress =
      order.serviceType === '到店美甲'
        ? (this.normalizeShopAddresses(
            order.technician?.shopAddresses ?? null,
          ).find(
            (item) =>
              [
                item.province,
                item.city,
                item.district,
                item.detailAddress,
                item.doorInfo,
              ]
                .filter(Boolean)
                .join(' ') === order.address,
          ) ?? null)
        : null;

    return {
      id: order.id,
      orderNo: order.orderNo,
      status: order.status,
      bookingPhase: order.bookingPhase ?? 'application',
      expectedDate: order.expectedDate ?? order.startTime,
      expectedTimeSlot: order.expectedTimeSlot ?? null,
      confirmedStartTime: order.confirmedStartTime ?? null,
      confirmedEndTime: order.confirmedEndTime ?? null,
      source: order.source ?? null,
      startTime: order.startTime,
      endTime: order.quickBooking && !order.totalDurationMinutes ? null : order.endTime,
      quickBooking: order.quickBooking === true,
      durationPending: order.quickBooking === true && !order.totalDurationMinutes,
      serviceType: order.serviceType ?? null,
      homeServiceFeeFen: order.homeServiceFeeFen || 0,
      homeServiceDistanceKm: order.homeServiceDistanceKm ?? null,
      remark: order.remark ?? null,
      address: order.address ?? null,
      quotePrice: order.quotePrice ?? null,
      quoteVersion: order.quoteVersion || 0,
      depositModeSnapshot: order.depositModeSnapshot || 'none',
      depositValueSnapshot: order.depositValueSnapshot || 0,
      pricingDetails: order.pricingDetails ? JSON.parse(order.pricingDetails) : null,
      acceptedProposal: order.acceptedProposal ? JSON.parse(order.acceptedProposal) : null,
      bookingType: order.bookingType ?? 'legacy',
      serviceSubtotalFen: order.serviceSubtotalFen ?? 0,
      discountAmountFen: order.discountAmountFen ?? 0,
      finalPriceFen: order.finalPriceFen ?? null,
      totalDurationMinutes: order.totalDurationMinutes ?? null,
      serviceLines: (order.serviceLines ?? []).map((line: any) => ({
        id: line.id,
        serviceId: line.serviceId ?? null,
        servicePublicId: line.servicePublicIdSnapshot ?? null,
        name: line.nameSnapshot,
        unitPriceFen: line.unitPriceFen,
        durationMinutes: line.durationMinutes,
        quantity: line.quantity,
        subtotalFen: line.subtotalFen,
        source: line.source,
      })),
      intentWorks: (order.intentWorks ?? []).map((item: any) => item.work),
      fundDiscountAmount: order.fundDiscountAmount ?? 0,
      paymentStatus: order.paymentStatus ?? 'unpaid',
      tradeStatus: order.tradeStatus ?? null,
      tradeCreatedAt: order.tradeCreatedAt ?? null,
      fulfillmentStatus: order.fulfillmentStatus ?? null,
      tradeOrder: order.tradeOrder ?? null,
      paidAmount: order.paidAmount ?? 0,
      paidAt: order.paidAt ?? null,
      quoteRemark: order.quoteRemark ?? null,
      quotedAt: order.quotedAt ?? null,
      isDepositPaid: order.isDepositPaid,
      depositAmount: order.depositAmount ?? 0,
      balanceAmount: Math.max(
        0,
        (order.quotePrice ?? 0) -
          (order.fundDiscountAmount ?? 0) -
          (order.depositAmount ?? 0),
      ),
      customTitle: order.customTitle ?? null,
      customDescription: order.customDescription ?? null,
      customImages: order.customImages
        ? (() => {
            try {
              return JSON.parse(order.customImages);
            } catch {
              return [];
            }
          })()
        : [],
      clientPhotos: this.parsePhotoList(order.clientPhotos),
      technician: order.technician
        ? {
            id: order.technician.id,
            name: order.technician.name,
            phone: order.technician.phone,
            avatarUrl: order.technician.avatarUrl,
            wechat: (() => {
              const raw = order.technician.socialMedia;
              if (!raw) return null;
              if (typeof raw === 'object') return raw.wechat || null;
              try {
                const parsed = JSON.parse(raw);
                return parsed && typeof parsed === 'object' ? (parsed.wechat || null) : null;
              } catch {
                return null;
              }
            })(),
          }
        : null,
      shopAddress: matchedShopAddress
        ? {
            name: matchedShopAddress.name,
            phone: matchedShopAddress.phone,
            guidanceEnabled: matchedShopAddress.guidance?.enabled === true,
            province: matchedShopAddress.province,
            city: matchedShopAddress.city,
            district: matchedShopAddress.district,
            detailAddress: matchedShopAddress.detailAddress,
            doorInfo: matchedShopAddress.doorInfo,
          }
        : null,
      customer: order.customer
        ? {
            id: order.customer.id,
            name:
              order.clientUser?.nickname ||
              order.clientUser?.phone ||
              order.customer.phone ||
              null,
            phone: order.clientUser?.phone || order.customer.phone || null,
          }
        : null,
      clientAddress: order.clientAddress ?? null,
      review: order.review ? this.mapReview(order.review) : null,
      sourceWork: order.sourceWork ?? null,
      promotion: order.promotion ?? null,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }

  private mapReview(review: any) {
    let photos: string[] = [];
    if (review.photos) {
      try {
        photos = JSON.parse(review.photos);
      } catch {
        photos = [];
      }
    }
    return {
      id: review.id,
      orderId: review.orderId,
      rating: review.rating,
      content: review.content ?? '',
      photos,
      photoUseAuthorized: Boolean(review.photoUseAuthorized),
      photoUseAuthorizedAt: review.photoUseAuthorizedAt ?? null,
      createdAt: review.createdAt,
      updatedAt: review.updatedAt,
    };
  }

  private parsePhotoList(value?: string | null): string[] {
    if (!value) return [];
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === 'string')
        : [];
    } catch {
      return [];
    }
  }

  private canUpdateOrder(order: any) {
    return ['pending_quote', 'pending_agree', 'pending_confirm'].includes(
      order.status,
    );
  }

  private buildStartTime(serviceDate: string, startTime: string) {
    return parseBusinessDateTime(serviceDate, startTime);
  }

  private buildDefaultBusinessHours(): ShopBusinessHour[] {
    return Array.from({ length: 7 }, (_, weekday) => ({
      weekday,
      start: '10:00',
      end: '21:00',
      closed: false,
    }));
  }

  private normalizeShopAddresses(
    shopAddressesRaw: string | null,
  ): ShopAddressConfig[] {
    if (!shopAddressesRaw) {
      return [];
    }

    try {
      const parsed = JSON.parse(shopAddressesRaw);
      if (!Array.isArray(parsed)) {
        return [];
      }

      return parsed.map((item: any) => {
        const defaultBusinessHours = this.buildDefaultBusinessHours();
        const configuredBusinessHours = Array.isArray(item?.businessHours)
          ? item.businessHours
          : [];
        const businessHours = defaultBusinessHours.map((defaultItem) => {
          const matchedItem = configuredBusinessHours.find(
            (candidate: any) => candidate?.weekday === defaultItem.weekday,
          );
          return matchedItem
            ? {
                ...defaultItem,
                ...matchedItem,
              }
            : defaultItem;
        });

        return {
          ...item,
          enabled: item?.enabled ?? true,
          businessHours,
        };
      });
    } catch {
      return [];
    }
  }

  private getWeekday(serviceDate: string) {
    return new Date(`${serviceDate}T00:00:00`).getDay();
  }

  private timeToMinutes(value: string) {
    const [hours, minutes] = value.split(':').map((item) => Number(item));
    if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
      throw new BadRequestException('预约时间格式无效');
    }

    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      throw new BadRequestException('预约时间格式无效');
    }

    return hours * 60 + minutes;
  }

  private assertShopOrderAvailability(
    shopAddress: ShopAddressConfig,
    serviceDate: string,
    startTime: string,
    durationMinutes = 120,
  ) {
    if (shopAddress.enabled === false || shopAddress.bookingSelected !== true) {
      throw new BadRequestException('该店铺当前已关闭，暂不可预约');
    }

    const businessHours =
      Array.isArray(shopAddress.businessHours) &&
      shopAddress.businessHours.length > 0
        ? shopAddress.businessHours
        : this.buildDefaultBusinessHours();
    const weekday = this.getWeekday(serviceDate);
    const matchedHours = businessHours.find((item) => item.weekday === weekday);

    if (!matchedHours || matchedHours.closed) {
      throw new BadRequestException('预约时间不在店铺营业时间内');
    }

    const bookingMinutes = this.timeToMinutes(startTime);
    const startMinutes = this.timeToMinutes(matchedHours.start);
    const endMinutes = this.timeToMinutes(matchedHours.end);

    if (endMinutes <= startMinutes) {
      throw new BadRequestException('该店铺营业时间配置异常，请联系美甲师');
    }

    if (
      !Number.isFinite(durationMinutes) ||
      durationMinutes <= 0 ||
      bookingMinutes < startMinutes ||
      bookingMinutes + durationMinutes > endMinutes
    ) {
      throw new BadRequestException('完整服务时间不在店铺营业时间内');
    }
  }

  private async assertOrderConflict(
    technicianId: number,
    startTime: Date,
    endTime: Date,
    ignoreId?: number,
  ) {
    const conflict = await this.prisma.order.findFirst({
      where: {
        technicianId,
        status: { in: ['pending_home', 'pending_shop'] },
        NOT: ignoreId ? { id: ignoreId } : undefined,
        startTime: {
          lt: endTime,
        },
        endTime: {
          gt: startTime,
        },
      },
      select: { id: true },
    });

    if (conflict) {
      throw new BadRequestException('该时段已被预约，请选择其他时间');
    }
  }

  private async assertNoBlockedConflict(
    tx: Prisma.TransactionClient,
    techId: number,
    startTime: Date,
    blockEnd: Date,
    ignoreOrderId?: number,
    slotCapacity = 1,
  ) {
    await assertSlotCapacityAvailable(
      tx,
      techId,
      startTime,
      blockEnd,
      slotCapacity,
      ignoreOrderId,
    );
  }

  private normalizeCity(s?: string | null) {
    return (s || '').trim().replace(/市$/, '');
  }
  private assertSameCity(
    tech: { province?: string | null; city?: string | null },
    addr: { province?: string | null; city?: string | null },
  ) {
    if (!tech.city) return;
    const cityOk =
      this.normalizeCity(addr.city) === this.normalizeCity(tech.city);
    if (!cityOk) {
      throw new BadRequestException('跨城美甲无法预约');
    }
  }

  private async resolveOrderAddressAndCustomerName(
    clientUserId: number,
    client: { nickname: string | null; phone: string },
    technician: {
      shopAddresses: string | null;
      province?: string | null;
      city?: string | null;
    },
    dto: CreateClientOrderDto,
    durationMinutes: number,
  ) {
    if (dto.serviceType === '上门美甲') {
      if (!dto.addressId) {
        throw new BadRequestException('请选择上门服务地址');
      }

      const address = await this.prisma.clientAddress.findFirst({
        where: {
          id: dto.addressId,
          clientId: clientUserId,
        },
      });

      if (!address) {
        throw new NotFoundException('地址不存在');
      }


      return {
        addressId: address.id,
        orderAddress: this.formatAddress(address),
        customerName: address.contactName || client.nickname || client.phone,
      };
    }

    if (dto.serviceType === '到店美甲') {
      if (!dto.shopAddress) {
        throw new BadRequestException('请选择到店服务地址');
      }

      const technicianShopAddresses = this.normalizeShopAddresses(
        technician.shopAddresses,
      );
      const matchedShopAddress = technicianShopAddresses.find(
        (item: any) => item.name === dto.shopAddress?.name,
      );

      if (!matchedShopAddress) {
        throw new BadRequestException('请选择有效的店铺地址');
      }

      this.assertShopOrderAvailability(
        matchedShopAddress,
        dto.serviceDate,
        dto.startTime,
        durationMinutes,
      );

      const orderAddress = [
        matchedShopAddress.province,
        matchedShopAddress.city,
        matchedShopAddress.district,
        matchedShopAddress.detailAddress,
        matchedShopAddress.doorInfo,
      ]
        .filter((item: string | undefined) => Boolean(item))
        .join(' ');

      return {
        addressId: null,
        orderAddress,
        customerName: client.nickname || client.phone,
      };
    }

    throw new BadRequestException('请选择有效的服务类型');
  }

  async getBlockedSlots(techId: number) {
    const now = new Date();
    const blockedSlots = await this.prisma.blockedTimeSlot.findMany({
      where: {
        techId,
        endTime: { gte: now },
      },
      select: {
        orderId: true,
        startTime: true,
        endTime: true,
      },
      orderBy: { startTime: 'asc' },
    });

    return blockedSlots;
  }

  private formatAddress(address: {
    province: string | null;
    city: string | null;
    district: string | null;
    detailAddress: string | null;
    doorInfo: string | null;
  }) {
    return [
      address.province,
      address.city,
      address.district,
      address.detailAddress,
      address.doorInfo,
    ]
      .filter((item): item is string => Boolean(item))
      .join(' ');
  }

  private generateOrderNo() {
    return `OD${Date.now()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  }

  private generateRevenueNo() {
    return `RV${Date.now()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  }
}
