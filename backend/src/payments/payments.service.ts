import { ChatGateway } from '../chat/chat.gateway';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../common/prisma/prisma.service';
import * as crypto from 'crypto';
import { forwardRef, Inject, Optional } from '@nestjs/common';
import { ReferralQualificationService } from '../referrals/referral-qualification.service';
import { revenueSnapshot } from '../orders/order-accounting';
import { WechatPlatformConfigService } from '../wechat-platform-config/wechat-platform-config.service';
import { WechatPayService } from './wechat-pay.service';
import { WechatAuthService } from '../wechat-auth/wechat-auth.service';
import { AssistantOrdersService } from '../assistant-admin/assistant-orders.service';
import {
  assertMiniProgramFeatureDisabled,
  isMiniProgramLaunchMode,
} from '../common/miniprogram-launch-mode';
import {
  calculateSubscriptionExpiry,
  calculateUpgradeProration,
  isAllowedDurationMonths,
  isPlanCurrentlyEffective,
  normalizeDurationMonths,
  resolvePlanPricing,
} from '../subscriptions/subscription-pricing.util';

export type OrderPaymentType = 'deposit' | 'final';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    @Optional()
    private readonly referralQualification?: ReferralQualificationService,
    @Optional()
    private readonly platformConfig?: WechatPlatformConfigService,
    @Optional()
    private readonly wechatPay?: WechatPayService,
    @Optional() private readonly chatGateway?: ChatGateway,
    @Optional() private readonly wechatAuth?: WechatAuthService,
    @Optional()
    @Inject(forwardRef(() => AssistantOrdersService))
    private readonly assistantOrders?: AssistantOrdersService,
  ) {}

  async createOrderPayment(
    _clientUserId: number,
    _orderId: number,
    _paymentType: OrderPaymentType,
    _idempotencyKey: string,
  ): Promise<never> {
    throw new ServiceUnavailableException(
      'OnlyNail 为纯美甲师工作台工具，不做服务交易在线支付也不触碰资金，服务费用请由双方线下结算',
    );
  }

  async createSubscriptionPayment(
    technicianId: number,
    planCode: string,
    idempotencyKey?: string,
    wechatCode?: string,
    durationMonths?: number,
    tradeType: 'jsapi' | 'native' = 'jsapi',
  ) {
    const resolvedTradeType = tradeType === 'native' ? 'native' : 'jsapi';
    const normalizedPlanCode = String(planCode || '').trim().toLowerCase();
    if (!normalizedPlanCode) {
      throw new BadRequestException('请选择有效的套餐');
    }
    if (durationMonths != null && !isAllowedDurationMonths(durationMonths)) {
      throw new BadRequestException('仅支持选择 1、3、6、12 个月');
    }

    const plan = await this.prisma.subscriptionPlan.findFirst({
      where: { code: normalizedPlanCode, status: 'active' },
    });
    if (!plan) throw new NotFoundException('套餐不存在');
    const now = new Date();
    if (!isPlanCurrentlyEffective({ ...plan, status: plan.status || 'active' }, now)) {
      throw new BadRequestException('该套餐暂未生效或已过期');
    }
    const pricing = resolvePlanPricing(plan, now);
    if (pricing.effectivePrice <= 0) {
      throw new BadRequestException('免费套餐无需在线支付');
    }

    const resolvedDurationMonths = normalizeDurationMonths(
      durationMonths,
      plan.billingCycle,
    );
    const normalizedKey = (
      idempotencyKey ||
      `SUB_${technicianId}_${normalizedPlanCode}_${resolvedDurationMonths}M_${Date.now()}`
    ).trim();

    const existing = await this.prisma.paymentOrder.findUnique({
      where: { idempotencyKey: normalizedKey },
    });
    if (existing) {
      if (existing.technicianId !== technicianId) {
        throw new ConflictException('支付幂等键已被其他美甲师使用');
      }
      return this.mapPayment(existing);
    }

    const currentSub = await this.prisma.technicianSubscription.findUnique({
      where: { technicianId },
      include: { plan: true },
    });
    const proration = calculateUpgradeProration(
      currentSub,
      plan,
      now,
      undefined,
      resolvedDurationMonths,
    );
    const amountCents = proration.payableCents;
    const durationPayloadMeta = {
      durationMonths: resolvedDurationMonths,
      discountRate: proration.discountRate,
      originalTotalCents: proration.originalTotalCents,
      discountedTotalCents: proration.discountedTotalCents,
    };

    if (amountCents === 0) {
      const zeroPaymentNo = `SUB${Date.now()}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const zeroExpiredAt = calculateSubscriptionExpiry(
        plan.billingCycle,
        now,
        resolvedDurationMonths,
      );
      const paidOrder = await this.prisma.$transaction(async (tx) => {
        const order = await tx.paymentOrder.create({
          data: {
            paymentNo: zeroPaymentNo,
            subscriptionId: currentSub?.id ?? null,
            technicianId,
            paymentType: 'subscription',
            amountCents: 0,
            channel: 'wechat',
            status: 'paid',
            paidAt: now,
            providerTradeNo: `PRORATION_${zeroPaymentNo}`,
            idempotencyKey: normalizedKey,
            failureReason: null,
            providerPayload: JSON.stringify({
              targetPlanCode: plan.code,
              targetPlanId: plan.id,
              deductionCents: proration.deductionCents,
              effectivePriceCents: pricing.effectivePriceCents,
              ...durationPayloadMeta,
              zeroPayUpgraded: true,
            }),
          },
        });
        await tx.technicianSubscription.upsert({
          where: { technicianId },
          create: {
            technicianId,
            planId: plan.id,
            status: 'active',
            startedAt: now,
            expiredAt: zeroExpiredAt,
            lastPaidAmountCents: proration.deductionCents,
          },
          update: {
            planId: plan.id,
            status: 'active',
            startedAt: now,
            expiredAt: zeroExpiredAt,
            lastPaidAmountCents: proration.deductionCents,
            pendingPlanCode: null,
            changeEffectiveAt: null,
            cancelledAt: null,
          },
        });
        await tx.subscriptionChange.create({
          data: {
            technicianId,
            fromPlanCode: currentSub?.plan?.code ?? null,
            toPlanCode: plan.code,
            reason: 'proration_upgrade',
            effectiveAt: now,
          },
        });
        return order;
      });
      return {
        ...this.mapPayment(paidOrder),
        zeroPayUpgraded: true,
        paid: true,
        durationMonths: resolvedDurationMonths,
        deductionAmount: proration.deductionAmount,
      };
    }
    const isProd = this.config.get('NODE_ENV') === 'production';
    const mockEnabled = this.config.get('PAYMENT_PROVIDER') === 'mock';
    if (mockEnabled && isProd) {
      throw new ServiceUnavailableException('生产环境禁止使用模拟支付通道');
    }
    if (!mockEnabled) {
      if (
        !this.platformConfig ||
        !(await this.platformConfig.isPaymentAvailable({
          allowInLaunchMode: true,
        }))
      ) {
        throw new ServiceUnavailableException(
          '微信支付尚未完成配置或未通过校验，请先在超管后台完成微信支付配置并校验生效',
        );
      }
      if (!this.wechatPay) {
        throw new ServiceUnavailableException('微信支付服务不可用');
      }
    }

    let openId: string | null = null;
    if (!mockEnabled && resolvedTradeType === 'jsapi') {
      const credentials = await this.platformConfig!.getPaymentCredentials({
        allowInLaunchMode: true,
      });

      // 优先使用小程序本次 wx.login() 实时换取的当前付款手机微信 openId，
      // 避免与账号历史绑定的微信号不一致触发微信「下单账号与支付账号不一致」拦截。
      if (wechatCode && this.wechatAuth) {
        try {
          if (typeof this.wechatAuth.resolveOpenIdByCode === 'function') {
            openId = await this.wechatAuth.resolveOpenIdByCode(wechatCode);
          } else {
            const session = await (this.wechatAuth as any).exchangeCode(
              wechatCode,
            );
            openId = session?.openid ?? null;
          }
        } catch (err) {
          console.warn('resolveOpenIdByCode for technician payment failed', err);
        }
      }

      // 仅当客户端未传 code 时，回退使用历史绑定 openId
      if (!openId) {
        const identity = await this.prisma.wechatIdentity.findFirst({
          where: { technicianId, appId: credentials.appId },
          select: { openId: true },
        });
        openId = identity?.openId ?? null;
      }

      if (!openId) {
        throw new BadRequestException('未获取到当前微信支付身份，请重新打开小程序后再试');
      }
    }

    const generatedPaymentNo = `SUB${Date.now()}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const mockCodeUrl =
      resolvedTradeType === 'native'
        ? `weixin://wxpay/bizpayurl?pr=MOCK_${generatedPaymentNo}`
        : undefined;

    const payment = await this.prisma.paymentOrder.create({
      data: {
        paymentNo: generatedPaymentNo,
        subscriptionId: currentSub?.id ?? null,
        technicianId,
        paymentType: 'subscription',
        amountCents,
        channel: 'wechat',
        status: 'pending',
        idempotencyKey: normalizedKey,
        failureReason: null,
        providerPayload: JSON.stringify(
          mockEnabled
            ? {
                mock: true,
                tradeType: resolvedTradeType,
                ...(mockCodeUrl ? { codeUrl: mockCodeUrl } : {}),
                targetPlanCode: plan.code,
                targetPlanId: plan.id,
                deductionCents: proration.deductionCents,
                effectivePriceCents: pricing.effectivePriceCents,
                ...durationPayloadMeta,
              }
            : {
                tradeType: resolvedTradeType,
                targetPlanCode: plan.code,
                targetPlanId: plan.id,
                deductionCents: proration.deductionCents,
                effectivePriceCents: pricing.effectivePriceCents,
                ...durationPayloadMeta,
              },
        ),
      },
    });

    if (mockEnabled) {
      return {
        ...this.mapPayment(payment),
        tradeType: resolvedTradeType,
        ...(mockCodeUrl ? { codeUrl: mockCodeUrl } : {}),
        durationMonths: resolvedDurationMonths,
        deductionAmount: proration.deductionAmount,
      };
    }

    try {
      const durationSuffix =
        String(plan.billingCycle || '').toLowerCase() === 'monthly'
          ? `(${resolvedDurationMonths}个月)`
          : '';
      const description = `OnlyNail美甲师工作台-${plan.name}${durationSuffix}`;
      const gatewayPayload =
        resolvedTradeType === 'native'
          ? await this.wechatPay!.createNativePayment({
              paymentNo: payment.paymentNo,
              amountCents,
              description,
            })
          : await this.wechatPay!.createJsapiPayment({
              paymentNo: payment.paymentNo,
              amountCents,
              description,
              openId: openId!,
            });
      const providerPayload = {
        ...gatewayPayload,
        tradeType: resolvedTradeType,
        targetPlanCode: plan.code,
        targetPlanId: plan.id,
        deductionCents: proration.deductionCents,
        effectivePriceCents: pricing.effectivePriceCents,
        ...durationPayloadMeta,
      };
      const ready = await this.prisma.paymentOrder.update({
        where: { id: payment.id },
        data: { providerPayload: JSON.stringify(providerPayload) },
      });
      return {
        ...this.mapPayment(ready),
        tradeType: resolvedTradeType,
        ...('codeUrl' in gatewayPayload ? { codeUrl: gatewayPayload.codeUrl } : {}),
        durationMonths: resolvedDurationMonths,
        deductionAmount: proration.deductionAmount,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '微信支付下单失败';
      await this.markFailed(payment.id, message);
      throw error;
    }
  }

  async confirmMockSubscriptionPayment(
    technicianId: number,
    paymentNo: string,
  ) {
    if (
      this.config.get('NODE_ENV') === 'production' ||
      this.config.get('PAYMENT_PROVIDER') !== 'mock'
    ) {
      throw new ForbiddenException('当前环境禁止调用模拟支付确认接口');
    }
    const payment = await this.prisma.paymentOrder.findUnique({
      where: { paymentNo },
    });
    if (
      !payment ||
      payment.technicianId !== technicianId ||
      payment.paymentType !== 'subscription'
    ) {
      throw new NotFoundException('支付单不存在');
    }
    let payload: { mock?: boolean } | null = null;
    try {
      payload = payment.providerPayload
        ? JSON.parse(payment.providerPayload)
        : null;
    } catch {}
    if (!payload?.mock) {
      throw new ForbiddenException('真实支付订单不允许通过模拟接口确认');
    }
    return this.confirmPaid(paymentNo, `MOCK_TR_${Date.now()}`);
  }

  async getSubscriptionPaymentStatus(technicianId: number, paymentNo: string) {
    const payment = await this.prisma.paymentOrder.findUnique({
      where: { paymentNo },
    });
    if (
      !payment ||
      payment.technicianId !== technicianId ||
      payment.paymentType !== 'subscription'
    ) {
      throw new NotFoundException('支付单不存在');
    }
    if (payment.status === 'paid') {
      return { payment: this.mapPayment(payment), paid: true };
    }

    let payload: { mock?: boolean } | null = null;
    try {
      payload = payment.providerPayload
        ? JSON.parse(payment.providerPayload)
        : null;
    } catch {}

    if (
      payment.status === 'pending' &&
      !payload?.mock &&
      this.wechatPay &&
      this.platformConfig
    ) {
      try {
        const transaction = await this.wechatPay.queryTransactionByOutTradeNo(
          payment.paymentNo,
        );
        if (
          transaction.trade_state === 'SUCCESS' &&
          transaction.transaction_id &&
          transaction.amount?.total === payment.amountCents
        ) {
          const confirmed = await this.confirmPaid(
            payment.paymentNo,
            transaction.transaction_id,
            transaction.amount?.payer_total ?? transaction.amount?.total,
          );
          return { payment: confirmed, paid: true };
        }
        if (
          transaction.trade_state &&
          ['CLOSED', 'REVOKED', 'PAYERROR'].includes(transaction.trade_state)
        ) {
          await this.markFailed(
            payment.id,
            transaction.trade_state_desc || `微信支付状态：${transaction.trade_state}`,
          );
          const failed = await this.prisma.paymentOrder.findUniqueOrThrow({
            where: { id: payment.id },
          });
          return { payment: this.mapPayment(failed), paid: false };
        }
      } catch {
        // 查单网络抖动时返回当前本地状态，交由客户端继续轮询或等待微信异步回调
      }
    }

    return {
      payment: this.mapPayment(payment),
      paid: payment.status === 'paid',
    };
  }

  private normalizeChinesePhone(raw: string): string {
    const phone = String(raw || '').trim();
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      throw new BadRequestException('请输入正确的 11 位中国大陆手机号');
    }
    return phone;
  }

  private maskPhone(phone: string): string {
    return phone.length === 11
      ? `${phone.slice(0, 3)}****${phone.slice(7)}`
      : phone;
  }

  async createPublicSubscriptionPaymentByPhone(input: {
    planCode: string;
    phone: string;
    confirmPhone: string;
    durationMonths?: number;
    tradeType?: 'native' | 'h5';
    clientIp?: string;
    idempotencyKey?: string;
  }) {
    const phone = this.normalizeChinesePhone(input.phone);
    const confirmPhone = this.normalizeChinesePhone(input.confirmPhone);
    if (phone !== confirmPhone) {
      throw new BadRequestException('两次输入的手机号不一致，请重新核对');
    }

    const technician = await this.prisma.technician.findUnique({
      where: { phone },
      select: { id: true, name: true, phone: true, isDemo: true },
    });
    if (!technician || technician.isDemo) {
      throw new NotFoundException(
        '未找到该手机号对应的 OnlyNail 小程序美甲师账号，请先微信扫码登录小程序并绑定此手机号后再购买，以免套餐无法自动生效',
      );
    }

    const normalizedPlanCode = String(input.planCode || '').trim().toLowerCase();
    if (!normalizedPlanCode) {
      throw new BadRequestException('请选择有效的套餐');
    }
    if (
      input.durationMonths != null &&
      !isAllowedDurationMonths(input.durationMonths)
    ) {
      throw new BadRequestException('仅支持选择 1、3、6、12 个月');
    }

    const plan = await this.prisma.subscriptionPlan.findFirst({
      where: { code: normalizedPlanCode, status: 'active' },
    });
    if (!plan) throw new NotFoundException('套餐不存在或已下架');

    const now = new Date();
    if (
      !isPlanCurrentlyEffective(
        { ...plan, status: plan.status || 'active' },
        now,
      )
    ) {
      throw new BadRequestException('该套餐暂未生效或已过期');
    }

    const pricing = resolvePlanPricing(plan, now);
    if (pricing.effectivePrice <= 0) {
      throw new BadRequestException('免费套餐无需在线支付');
    }

    const resolvedDurationMonths = normalizeDurationMonths(
      input.durationMonths,
      plan.billingCycle,
    );
    const normalizedKey = (
      input.idempotencyKey ||
      `PUBSUB_${technician.id}_${normalizedPlanCode}_${resolvedDurationMonths}M_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`
    ).trim();

    const currentSub = await this.prisma.technicianSubscription.findUnique({
      where: { technicianId: technician.id },
      include: { plan: true },
    });
    const proration = calculateUpgradeProration(
      currentSub,
      plan,
      now,
      undefined,
      resolvedDurationMonths,
    );
    const amountCents = proration.payableCents;
    const durationPayloadMeta = {
      durationMonths: resolvedDurationMonths,
      discountRate: proration.discountRate,
      originalTotalCents: proration.originalTotalCents,
      discountedTotalCents: proration.discountedTotalCents,
      buyerPhone: phone,
      source: 'website_public_phone',
    };

    if (amountCents === 0) {
      const zeroPaymentNo = `SUB${Date.now()}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const zeroExpiredAt = calculateSubscriptionExpiry(
        plan.billingCycle,
        now,
        resolvedDurationMonths,
      );
      await this.prisma.$transaction(async (tx) => {
        await tx.paymentOrder.create({
          data: {
            paymentNo: zeroPaymentNo,
            subscriptionId: currentSub?.id ?? null,
            technicianId: technician.id,
            paymentType: 'subscription',
            amountCents: 0,
            channel: 'wechat',
            status: 'paid',
            paidAt: now,
            providerTradeNo: `PRORATION_${zeroPaymentNo}`,
            idempotencyKey: normalizedKey,
            failureReason: null,
            providerPayload: JSON.stringify({
              targetPlanCode: plan.code,
              targetPlanId: plan.id,
              deductionCents: proration.deductionCents,
              effectivePriceCents: pricing.effectivePriceCents,
              ...durationPayloadMeta,
              zeroPayUpgraded: true,
            }),
          },
        });
        await tx.technicianSubscription.upsert({
          where: { technicianId: technician.id },
          create: {
            technicianId: technician.id,
            planId: plan.id,
            status: 'active',
            startedAt: now,
            expiredAt: zeroExpiredAt,
            lastPaidAmountCents: proration.deductionCents,
          },
          update: {
            planId: plan.id,
            status: 'active',
            startedAt: now,
            expiredAt: zeroExpiredAt,
            lastPaidAmountCents: proration.deductionCents,
            pendingPlanCode: null,
            changeEffectiveAt: null,
            cancelledAt: null,
          },
        });
        await tx.subscriptionChange.create({
          data: {
            technicianId: technician.id,
            fromPlanCode: currentSub?.plan?.code ?? null,
            toPlanCode: plan.code,
            reason: 'proration_upgrade',
            effectiveAt: now,
          },
        });
      });
      return {
        paymentNo: zeroPaymentNo,
        amountCents: 0,
        amount: 0,
        planCode: plan.code,
        planName: plan.name,
        durationMonths: resolvedDurationMonths,
        deductionAmount: proration.deductionAmount,
        tradeType: 'native' as const,
        maskedPhone: this.maskPhone(phone),
        paid: true,
        zeroPayUpgraded: true,
        expiredAt: zeroExpiredAt?.toISOString() ?? null,
      };
    }

    const isProd = this.config.get('NODE_ENV') === 'production';
    const mockEnabled = this.config.get('PAYMENT_PROVIDER') === 'mock';
    if (mockEnabled && isProd) {
      throw new ServiceUnavailableException('生产环境禁止使用模拟支付通道');
    }
    if (!mockEnabled) {
      if (
        !this.platformConfig ||
        !(await this.platformConfig.isPaymentAvailable({
          allowInLaunchMode: true,
        }))
      ) {
        throw new ServiceUnavailableException(
          '微信支付尚未完成配置，请稍后重试或在微信小程序内开通',
        );
      }
      if (!this.wechatPay) {
        throw new ServiceUnavailableException('微信支付服务暂不可用');
      }
    }

    const requestedTradeType = input.tradeType === 'h5' ? 'h5' : 'native';
    const generatedPaymentNo = `SUB${Date.now()}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const mockCodeUrl = `weixin://wxpay/bizpayurl?pr=MOCK_${generatedPaymentNo}`;

    const payment = await this.prisma.paymentOrder.create({
      data: {
        paymentNo: generatedPaymentNo,
        subscriptionId: currentSub?.id ?? null,
        technicianId: technician.id,
        paymentType: 'subscription',
        amountCents,
        channel: 'wechat',
        status: 'pending',
        idempotencyKey: normalizedKey,
        failureReason: null,
        providerPayload: JSON.stringify(
          mockEnabled
            ? {
                mock: true,
                tradeType: 'native',
                codeUrl: mockCodeUrl,
                targetPlanCode: plan.code,
                targetPlanId: plan.id,
                deductionCents: proration.deductionCents,
                effectivePriceCents: pricing.effectivePriceCents,
                ...durationPayloadMeta,
              }
            : {
                tradeType: requestedTradeType,
                targetPlanCode: plan.code,
                targetPlanId: plan.id,
                deductionCents: proration.deductionCents,
                effectivePriceCents: pricing.effectivePriceCents,
                ...durationPayloadMeta,
              },
        ),
      },
    });

    if (mockEnabled) {
      return {
        paymentNo: payment.paymentNo,
        amountCents: payment.amountCents,
        amount: payment.amountCents / 100,
        planCode: plan.code,
        planName: plan.name,
        durationMonths: resolvedDurationMonths,
        deductionAmount: proration.deductionAmount,
        tradeType: 'native' as const,
        codeUrl: mockCodeUrl,
        maskedPhone: this.maskPhone(phone),
        mock: true,
      };
    }

    const durationSuffix =
      String(plan.billingCycle || '').toLowerCase() === 'monthly'
        ? `(${resolvedDurationMonths}个月)`
        : '';
    const description = `OnlyNail小程序-${plan.name}${durationSuffix}`.slice(
      0,
      127,
    );
    const websiteOrigin =
      process.env.WEBSITE_PUBLIC_ORIGIN || ['https:', '', 'lunails.cn'].join('/');

    try {
      let resolvedTradeType: 'native' | 'h5' = requestedTradeType;
      let codeUrl: string | undefined;
      let h5Url: string | undefined;
      let fallbackNotice: string | undefined;

      if (requestedTradeType === 'h5') {
        try {
          const h5Res = await this.wechatPay!.createH5Payment({
            paymentNo: payment.paymentNo,
            amountCents,
            description,
            payerClientIp: input.clientIp || '127.0.0.1',
            wapUrl: websiteOrigin,
            wapName: 'OnlyNail小程序订阅',
          });
          h5Url = h5Res.h5Url;
          resolvedTradeType = 'h5';
        } catch {
          const nativeRes = await this.wechatPay!.createNativePayment({
            paymentNo: payment.paymentNo,
            amountCents,
            description,
          });
          codeUrl = nativeRes.codeUrl;
          resolvedTradeType = 'native';
          fallbackNotice =
            '当前商户未开通 H5 直跳，已自动切换为微信支付二维码（可长按/截图扫码完成支付）';
        }
      } else {
        const nativeRes = await this.wechatPay!.createNativePayment({
          paymentNo: payment.paymentNo,
          amountCents,
          description,
        });
        codeUrl = nativeRes.codeUrl;
        resolvedTradeType = 'native';
      }

      const providerPayload = {
        tradeType: resolvedTradeType,
        ...(codeUrl ? { codeUrl } : {}),
        ...(h5Url ? { h5Url } : {}),
        targetPlanCode: plan.code,
        targetPlanId: plan.id,
        deductionCents: proration.deductionCents,
        effectivePriceCents: pricing.effectivePriceCents,
        ...durationPayloadMeta,
      };
      await this.prisma.paymentOrder.update({
        where: { id: payment.id },
        data: { providerPayload: JSON.stringify(providerPayload) },
      });

      return {
        paymentNo: payment.paymentNo,
        amountCents: payment.amountCents,
        amount: payment.amountCents / 100,
        planCode: plan.code,
        planName: plan.name,
        durationMonths: resolvedDurationMonths,
        deductionAmount: proration.deductionAmount,
        tradeType: resolvedTradeType,
        ...(codeUrl ? { codeUrl } : {}),
        ...(h5Url ? { h5Url } : {}),
        ...(fallbackNotice ? { fallbackNotice } : {}),
        maskedPhone: this.maskPhone(phone),
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '微信支付下单失败';
      await this.markFailed(payment.id, message);
      throw error;
    }
  }

  async getPublicSubscriptionPaymentStatusByPhone(
    paymentNo: string,
    phoneRaw: string,
  ) {
    const phone = this.normalizeChinesePhone(phoneRaw);
    const payment = await this.prisma.paymentOrder.findUnique({
      where: { paymentNo: String(paymentNo || '').trim() },
      include: {
        technician: { select: { id: true, phone: true } },
      },
    });
    if (
      !payment ||
      payment.paymentType !== 'subscription' ||
      !payment.technicianId
    ) {
      throw new NotFoundException('订阅支付单不存在');
    }

    let payload: any = null;
    try {
      payload = payment.providerPayload
        ? JSON.parse(payment.providerPayload)
        : null;
    } catch {}

    const matchedPhone =
      payment.technician?.phone === phone || payload?.buyerPhone === phone;
    if (!matchedPhone) {
      throw new NotFoundException('订阅支付单不存在或手机号不匹配');
    }

    const statusRes = await this.getSubscriptionPaymentStatus(
      payment.technicianId,
      payment.paymentNo,
    );

    let activatedSubscription: {
      planCode: string;
      planName: string;
      status: string;
      expiredAt: string | null;
    } | null = null;

    if (statusRes.paid) {
      const sub = await this.prisma.technicianSubscription.findUnique({
        where: { technicianId: payment.technicianId },
        include: { plan: true },
      });
      if (sub) {
        activatedSubscription = {
          planCode: sub.plan.code,
          planName: sub.plan.name,
          status: sub.status,
          expiredAt: sub.expiredAt?.toISOString() ?? null,
        };
      }
    }

    return {
      paymentNo: statusRes.payment.paymentNo,
      status: statusRes.payment.status,
      paid: statusRes.paid,
      amountCents: statusRes.payment.amountCents,
      amount: statusRes.payment.amount,
      paidAt: statusRes.payment.paidAt ?? null,
      maskedPhone: this.maskPhone(phone),
      subscription: activatedSubscription,
    };
  }

  async confirmMockPublicSubscriptionPaymentByPhone(
    paymentNo: string,
    phoneRaw: string,
  ) {
    if (
      this.config.get('NODE_ENV') === 'production' ||
      this.config.get('PAYMENT_PROVIDER') !== 'mock'
    ) {
      throw new ForbiddenException('当前环境禁止调用模拟支付确认接口');
    }
    const phone = this.normalizeChinesePhone(phoneRaw);
    const payment = await this.prisma.paymentOrder.findUnique({
      where: { paymentNo: String(paymentNo || '').trim() },
      include: { technician: { select: { id: true, phone: true } } },
    });
    if (
      !payment ||
      payment.paymentType !== 'subscription' ||
      !payment.technicianId ||
      payment.technician?.phone !== phone
    ) {
      throw new NotFoundException('订阅支付单不存在或手机号不匹配');
    }
    await this.confirmMockSubscriptionPayment(
      payment.technicianId,
      payment.paymentNo,
    );
    return this.getPublicSubscriptionPaymentStatusByPhone(
      payment.paymentNo,
      phone,
    );
  }

  async cancelSubscriptionPayment(
    technicianId: number,
    paymentNo: string,
    reason?: string,
  ) {
    const payment = await this.prisma.paymentOrder.findUnique({
      where: { paymentNo },
    });
    if (
      !payment ||
      payment.technicianId !== technicianId ||
      payment.paymentType !== 'subscription'
    ) {
      throw new NotFoundException('支付单不存在');
    }
    if (payment.status !== 'pending') {
      return {
        payment: this.mapPayment(payment),
        cancelled: payment.status === 'cancelled',
      };
    }
    await this.prisma.paymentOrder.updateMany({
      where: { id: payment.id, status: 'pending' },
      data: {
        status: 'cancelled',
        failureReason: (reason || '用户取消支付').slice(0, 240),
      },
    });
    const latest = await this.prisma.paymentOrder.findUniqueOrThrow({
      where: { id: payment.id },
    });
    return {
      payment: this.mapPayment(latest),
      cancelled: latest.status === 'cancelled',
    };
  }

  async listForOrder(clientUserId: number, orderId: number) {
    const owned = await this.prisma.order.findFirst({
      where: { id: orderId, clientUserId },
      select: { id: true },
    });
    if (!owned) throw new NotFoundException('订单不存在');
    const payments = await this.prisma.paymentOrder.findMany({
      where: { orderId, clientUserId },
      orderBy: { createdAt: 'desc' },
    });
    return payments.map((item) => this.mapPayment(item));
  }

  async confirmPaid(
    paymentNo: string,
    providerTradeNo: string,
    paidAmountCents?: number,
  ) {
    const payment = await this.prisma.paymentOrder.findUnique({
      where: { paymentNo },
    });
    if (!payment) throw new NotFoundException('支付单不存在');
    if (payment.status === 'paid') return this.mapPayment(payment);
    if (payment.status !== 'pending') {
      throw new BadRequestException('当前支付单不能确认成功');
    }

    const resolvedPaidCents =
      typeof paidAmountCents === 'number' &&
      Number.isFinite(paidAmountCents) &&
      paidAmountCents >= 0
        ? Math.round(paidAmountCents)
        : payment.amountCents;
    let nextProviderPayload = payment.providerPayload;
    try {
      const parsed = payment.providerPayload
        ? JSON.parse(payment.providerPayload)
        : {};
      if (parsed && typeof parsed === 'object') {
        parsed.paidAmountCents = resolvedPaidCents;
        nextProviderPayload = JSON.stringify(parsed);
      }
    } catch {}

    let changedBooking: { id: number; technicianId: number } | undefined;
    const updated = await this.prisma.$transaction(async (tx) => {
      const paidAt = new Date();
      const claimed = await tx.paymentOrder.updateMany({
        where: { id: payment.id, status: 'pending' },
        data: {
          status: 'paid',
          providerTradeNo,
          paidAt,
          failureReason: null,
          ...(nextProviderPayload !== payment.providerPayload
            ? { providerPayload: nextProviderPayload }
            : {}),
        },
      });
      if (claimed.count !== 1) {
        return tx.paymentOrder.findUniqueOrThrow({ where: { id: payment.id } });
      }
      if (payment.orderId) {
        const order = await tx.order.findUniqueOrThrow({
          where: { id: payment.orderId },
        });
        const totals = await tx.paymentOrder.aggregate({
          where: { orderId: payment.orderId, status: 'paid' },
          _sum: { amountCents: true },
        });
        const paidAmount = (totals._sum.amountCents ?? 0) / 100;
        const payable = Math.max(
          0,
          (order.quotePrice ?? 0) - order.fundDiscountAmount,
        );
        const settledOrder = await tx.order.update({
          where: { id: payment.orderId },
          data: {
            paidAmount,
            paymentStatus: paidAmount >= payable ? 'paid' : 'partial',
            paidAt: paidAmount >= payable ? paidAt : null,
            ...(payment.paymentType === 'deposit'
              ? {
                  isDepositPaid: true,
                  depositStatus: 'paid',
                  depositConfirmedAt: paidAt,
                  tradeStatus: 'deposit_paid',
                  status:
                    order.fulfillmentStatus ||
                    (order.serviceType === '上门美甲'
                      ? 'pending_home'
                      : 'pending_shop'),
                  bookingPhase: 'booking',
                }
              : {
                  tradeStatus:
                    paidAmount >= payable ? 'paid' : 'balance_pending',
                  ...(paidAmount >= payable && order.status === 'in_progress'
                    ? {
                        status: 'completed',
                        bookingPhase: 'finished',
                        completedAt: paidAt,
                      }
                    : {}),
                }),
          },
        });
        await tx.bookingTradeOrder.updateMany({
          where: { bookingId: order.id, status: { not: 'cancelled' } },
          data: {
            paidAmount,
            status: paidAmount >= payable ? 'completed' : 'pending',
            currentPayStage:
              payment.paymentType === 'deposit' && paidAmount < payable
                ? 'balance'
                : payment.paymentType,
            completedAt: paidAmount >= payable ? paidAt : null,
          },
        });
        if (order.clientUserId) {
          const content =
            payment.paymentType === 'deposit'
              ? '定金支付成功，预约已进入履约阶段'
              : '尾款支付成功，预约已完成';
          const conversation = await tx.conversation.upsert({
            where: {
              clientId_techId: {
                clientId: order.clientUserId,
                techId: order.technicianId,
              },
            },
            update: { lastMessage: content, lastMessageAt: paidAt },
            create: {
              clientId: order.clientUserId,
              techId: order.technicianId,
              lastMessage: content,
              lastMessageAt: paidAt,
            },
          });
          await tx.message.createMany({
            data: [
              {
                conversationId: conversation.id,
                senderType: 'system',
                senderId: 0,
                receiverType: 'client',
                receiverId: order.clientUserId,
                messageType: 'system',
                content,
                relatedType: 'order',
                relatedId: order.id,
              },
              {
                conversationId: conversation.id,
                senderType: 'system',
                senderId: 0,
                receiverType: 'technician',
                receiverId: order.technicianId,
                messageType: 'system',
                content,
                relatedType: 'order',
                relatedId: order.id,
              },
            ],
          });
        }
        changedBooking = settledOrder;
        if (settledOrder.status === 'completed') {
          const accounting = revenueSnapshot(settledOrder);
          await tx.revenue.updateMany({
            where: { orderId: settledOrder.id },
            data: accounting,
          });
          if (this.referralQualification) {
            await this.referralQualification.qualifyCompletedOrder(
              tx,
              settledOrder,
            );
          }
        }
      }
      if (payment.paymentType === 'subscription' && payment.technicianId) {
        let payload: any = null;
        try {
          payload = payment.providerPayload
            ? JSON.parse(payment.providerPayload)
            : null;
        } catch {}
        const targetPlanCode = payload?.targetPlanCode;
        const targetPlanId = payload?.targetPlanId;
        const plan = targetPlanCode
          ? await tx.subscriptionPlan.findFirst({
              where: { code: targetPlanCode },
            })
          : targetPlanId
            ? await tx.subscriptionPlan.findUnique({
                where: { id: targetPlanId },
              })
            : payment.subscriptionId
              ? await tx.subscriptionPlan.findUnique({
                  where: { id: payment.subscriptionId },
                })
              : null;
        if (plan) {
          const currentSub = await tx.technicianSubscription.findUnique({
            where: { technicianId: payment.technicianId },
            include: { plan: true },
          });
          const now = new Date();
          const isRenewal = Boolean(
            currentSub &&
              currentSub.planId === plan.id &&
              currentSub.expiredAt &&
              currentSub.expiredAt > now,
          );
          const baseDate = isRenewal ? currentSub!.expiredAt! : now;
          const durationMonths = Number(payload?.durationMonths) || 1;
          const newExpiredAt = calculateSubscriptionExpiry(
            plan.billingCycle,
            baseDate,
            durationMonths,
          );
          const totalValueCents =
            resolvedPaidCents + (Number(payload?.deductionCents) || 0);

          await tx.technicianSubscription.upsert({
            where: { technicianId: payment.technicianId },
            create: {
              technicianId: payment.technicianId,
              planId: plan.id,
              status: 'active',
              startedAt: now,
              expiredAt: newExpiredAt,
              lastPaidAmountCents: totalValueCents,
            },
            update: {
              planId: plan.id,
              status: 'active',
              startedAt:
                isRenewal && currentSub?.status === 'active'
                  ? currentSub.startedAt
                  : now,
              expiredAt: newExpiredAt,
              lastPaidAmountCents: isRenewal
                ? (currentSub?.lastPaidAmountCents || 0) + totalValueCents
                : totalValueCents,
              pendingPlanCode: null,
              changeEffectiveAt: null,
              cancelledAt: null,
            },
          });

          await tx.subscriptionChange.create({
            data: {
              technicianId: payment.technicianId,
              fromPlanCode: currentSub?.plan?.code ?? null,
              toPlanCode: plan.code,
              reason: 'wechat_pay',
              effectiveAt: now,
            },
          });
        }
      }
      return tx.paymentOrder.findUniqueOrThrow({ where: { id: payment.id } });
    });
    if (changedBooking) this.chatGateway?.broadcastBookingChanged(changedBooking);
    return this.mapPayment(updated);
  }

  async handleWechatPaymentNotification(
    headers: Record<string, unknown>,
    rawBody: Buffer,
  ) {
    if (!this.wechatPay) {
      throw new ServiceUnavailableException('微信支付服务不可用');
    }
    const transaction = await this.wechatPay.parsePaymentNotification(
      headers,
      rawBody,
    );
    if (
      transaction.out_trade_no?.startsWith('AST') &&
      this.assistantOrders
    ) {
      return this.assistantOrders.handleWechatPaidNotification(transaction);
    }
    const payment = await this.prisma.paymentOrder.findUnique({
      where: { paymentNo: transaction.out_trade_no },
    });
    if (!payment) throw new NotFoundException('支付单不存在');
    if (transaction.amount?.total !== payment.amountCents) {
      throw new BadRequestException('微信支付回调金额不匹配');
    }
    if (!transaction.transaction_id) {
      throw new BadRequestException('微信支付交易号缺失');
    }
    await this.confirmPaid(
      payment.paymentNo,
      transaction.transaction_id,
      transaction.amount?.payer_total ?? transaction.amount?.total,
    );
    return { code: 'SUCCESS', message: '成功' };
  }

  async verifyAppleSubscription(
    technicianId: number,
    input: {
      planCode?: string;
      productId: string;
      transactionId: string;
      originalTransactionId?: string;
      jwsRepresentation?: string;
      purchaseDate?: string | number;
      expiresDate?: string | number;
      environment?: string;
      isRestore?: boolean;
    },
  ) {
    const expectedBundleId = (
      this.config.get<string>('APPLE_BUNDLE_ID') || 'cn.lunails.nailbook'
    ).trim();

    let decodedPayload: Record<string, any> | null = null;
    if (input.jwsRepresentation && input.jwsRepresentation.trim()) {
      decodedPayload = this.decodeAppleJwsPayload(input.jwsRepresentation);
      if (!decodedPayload) {
        throw new BadRequestException('Apple 交易凭证格式无效');
      }
      if (
        decodedPayload.bundleId &&
        String(decodedPayload.bundleId) !== expectedBundleId
      ) {
        throw new BadRequestException('Apple 交易所属应用不匹配');
      }
    }

    const productId = String(
      decodedPayload?.productId || input.productId || '',
    ).trim();
    const transactionId = String(
      decodedPayload?.transactionId || input.transactionId || '',
    ).trim();
    const originalTransactionId = String(
      decodedPayload?.originalTransactionId ||
        input.originalTransactionId ||
        transactionId,
    ).trim();
    const environment = String(
      decodedPayload?.environment || input.environment || 'Production',
    ).trim();

    if (!productId || !transactionId) {
      throw new BadRequestException('缺少 Apple 商品标识或交易号');
    }

    const derivedPlanCode = this.resolvePlanCodeFromAppleProductId(
      productId,
      input.planCode,
    );
    const plan = await this.prisma.subscriptionPlan.findFirst({
      where: { code: derivedPlanCode, status: 'active' },
    });
    if (!plan) {
      throw new NotFoundException(`未找到对应的订阅套餐：${derivedPlanCode}`);
    }

    const providerTradeNo = `apple_${transactionId}`;
    const existing = await this.prisma.paymentOrder.findUnique({
      where: { providerTradeNo },
    });
    if (existing) {
      if (existing.technicianId !== technicianId) {
        throw new ConflictException('该 Apple 交易已绑定至其他美甲师账号');
      }
      return {
        verified: true,
        alreadyProcessed: true,
        planCode: plan.code,
        paymentNo: existing.paymentNo,
      };
    }

    const now = new Date();
    const purchaseAt =
      this.parseAppleTimestamp(
        decodedPayload?.purchaseDate ?? input.purchaseDate,
      ) ?? now;
    const appleExpiresAt = this.parseAppleTimestamp(
      decodedPayload?.expiresDate ?? input.expiresDate,
    );
    const pricing = resolvePlanPricing(plan, now);
    const amountCents = pricing.effectivePriceCents;

    const payment = await this.prisma.$transaction(async (tx) => {
      const currentSub = await tx.technicianSubscription.findUnique({
        where: { technicianId },
        include: { plan: true },
      });

      const resolvedExpiredAt =
        appleExpiresAt && appleExpiresAt > now
          ? appleExpiresAt
          : calculateSubscriptionExpiry(
              plan.billingCycle,
              currentSub?.planId === plan.id &&
                currentSub?.expiredAt &&
                currentSub.expiredAt > now
                ? currentSub.expiredAt
                : purchaseAt,
            );

      const sub = await tx.technicianSubscription.upsert({
        where: { technicianId },
        create: {
          technicianId,
          planId: plan.id,
          status: 'active',
          startedAt: purchaseAt,
          expiredAt: resolvedExpiredAt,
          lastPaidAmountCents: amountCents,
        },
        update: {
          planId: plan.id,
          status: 'active',
          startedAt:
            currentSub?.planId === plan.id && currentSub?.status === 'active'
              ? currentSub.startedAt
              : purchaseAt,
          expiredAt: resolvedExpiredAt,
          lastPaidAmountCents: amountCents,
          pendingPlanCode: null,
          changeEffectiveAt: null,
          cancelledAt: null,
        },
      });

      const createdPayment = await tx.paymentOrder.create({
        data: {
          paymentNo: `APL${Date.now()}${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
          subscriptionId: sub.id,
          technicianId,
          paymentType: 'subscription',
          amountCents,
          channel: 'apple_iap',
          status: 'paid',
          paidAt: purchaseAt,
          providerTradeNo,
          idempotencyKey: `apple_iap_${transactionId}`,
          failureReason: null,
          providerPayload: JSON.stringify({
            productId,
            transactionId,
            originalTransactionId,
            environment,
            targetPlanCode: plan.code,
            targetPlanId: plan.id,
            expiresAt: resolvedExpiredAt?.toISOString() ?? null,
          }),
        },
      });

      await tx.subscriptionChange.create({
        data: {
          technicianId,
          fromPlanCode: currentSub?.plan?.code ?? null,
          toPlanCode: plan.code,
          reason: input.isRestore ? 'apple_iap_restore' : 'apple_iap_purchase',
          effectiveAt: purchaseAt,
          metadata: JSON.stringify({
            productId,
            transactionId,
            originalTransactionId,
            environment,
          }),
        },
      });

      return createdPayment;
    });

    return {
      verified: true,
      alreadyProcessed: false,
      planCode: plan.code,
      paymentNo: payment.paymentNo,
    };
  }

  async handleAppleServerNotification(signedPayload?: string) {
    if (!signedPayload || !signedPayload.trim()) {
      throw new BadRequestException('缺少 Apple signedPayload');
    }
    const outer = this.decodeAppleJwsPayload(signedPayload);
    if (!outer) {
      throw new BadRequestException('Apple 通知签名载荷格式无效');
    }

    const notificationType = String(outer.notificationType || '').toUpperCase();
    const signedTx = outer.data?.signedTransactionInfo;
    const txInfo =
      typeof signedTx === 'string'
        ? this.decodeAppleJwsPayload(signedTx)
        : null;

    if (!txInfo) {
      return { ok: true, notificationType, ignored: true };
    }

    const originalTxId = String(
      txInfo.originalTransactionId || txInfo.transactionId || '',
    ).trim();
    const transactionId = String(txInfo.transactionId || '').trim();
    const productId = String(txInfo.productId || '').trim();
    const expiresAt = this.parseAppleTimestamp(txInfo.expiresDate);

    if (!originalTxId) {
      return { ok: true, notificationType, ignored: true };
    }

    const matchedOrder = await this.prisma.paymentOrder.findFirst({
      where: {
        channel: 'apple_iap',
        OR: [
          { providerTradeNo: `apple_${originalTxId}` },
          { providerPayload: { contains: `"originalTransactionId":"${originalTxId}"` } },
        ],
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!matchedOrder?.technicianId) {
      return { ok: true, notificationType, matched: false };
    }

    const technicianId = matchedOrder.technicianId;

    if (['SUBSCRIBED', 'DID_RENEW', 'DID_CHANGE_RENEWAL_PREF'].includes(notificationType)) {
      const planCode = this.resolvePlanCodeFromAppleProductId(productId);
      const plan = await this.prisma.subscriptionPlan.findFirst({
        where: { code: planCode },
      });
      if (plan) {
        await this.prisma.technicianSubscription.updateMany({
          where: { technicianId },
          data: {
            planId: plan.id,
            status: 'active',
            ...(expiresAt ? { expiredAt: expiresAt } : {}),
            cancelledAt: null,
          },
        });
        await this.prisma.subscriptionChange.create({
          data: {
            technicianId,
            fromPlanCode: null,
            toPlanCode: plan.code,
            reason: `apple_webhook_${notificationType.toLowerCase()}`,
            effectiveAt: new Date(),
            metadata: JSON.stringify({ transactionId, originalTxId, productId }),
          },
        });
      }
    } else if (['EXPIRED', 'REVOKE', 'REFUND'].includes(notificationType)) {
      await this.prisma.technicianSubscription.updateMany({
        where: { technicianId },
        data: {
          status: 'expired',
          ...(expiresAt ? { expiredAt: expiresAt } : { expiredAt: new Date() }),
        },
      });
      await this.prisma.subscriptionChange.create({
        data: {
          technicianId,
          fromPlanCode: null,
          toPlanCode: 'free',
          reason: `apple_webhook_${notificationType.toLowerCase()}`,
          effectiveAt: new Date(),
          metadata: JSON.stringify({ transactionId, originalTxId, productId }),
        },
      });
    }

    return { ok: true, notificationType, matched: true };
  }

  private resolvePlanCodeFromAppleProductId(
    productId: string,
    explicitPlanCode?: string,
  ): string {
    const cleanedExplicit = String(explicitPlanCode || '').trim().toLowerCase();
    if (cleanedExplicit) return cleanedExplicit;
    const prefix = 'cn.lunails.nailbook.sub.';
    const lower = String(productId || '').trim().toLowerCase();
    if (lower.startsWith(prefix)) {
      return lower.slice(prefix.length);
    }
    const lastSegment = lower.split('.').pop() || lower;
    return lastSegment;
  }

  private decodeAppleJwsPayload(jws: string): Record<string, any> | null {
    const parts = String(jws || '').trim().split('.');
    if (parts.length !== 3) return null;
    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
      const json = Buffer.from(padded, 'base64').toString('utf8');
      const parsed = JSON.parse(json);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }

  private parseAppleTimestamp(value?: string | number | null): Date | null {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value === 'number' && Number.isFinite(value)) {
      const ms = value > 1e12 ? value : value * 1000;
      const d = new Date(ms);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    const num = Number(value);
    if (Number.isFinite(num) && String(value).trim().match(/^\d+(\.\d+)?$/)) {
      const ms = num > 1e12 ? num : num * 1000;
      const d = new Date(ms);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    const d = new Date(String(value));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  private async markFailed(id: number, reason: string) {
    await this.prisma.paymentOrder.update({
      where: { id },
      data: { status: 'failed', failureReason: reason.slice(0, 240) },
    });
  }

  private toCents(amount: number) {
    return Math.round(amount * 100);
  }

  private mapPayment(payment: any) {
    return {
      id: payment.id,
      paymentNo: payment.paymentNo,
      orderId: payment.orderId,
      subscriptionId: payment.subscriptionId,
      paymentType: payment.paymentType,
      amountCents: payment.amountCents,
      amount: payment.amountCents / 100,
      channel: payment.channel,
      status: payment.status,
      channelReady: payment.status !== 'channel_pending',
      unavailableReason: payment.failureReason || null,
      providerPayload: payment.providerPayload
        ? JSON.parse(payment.providerPayload)
        : null,
      paidAt: payment.paidAt,
      createdAt: payment.createdAt,
    };
  }
}
