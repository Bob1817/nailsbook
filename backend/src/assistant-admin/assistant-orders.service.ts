import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../common/prisma/prisma.service';
import { SmsService } from '../common/sms/sms.service';
import { WechatPlatformConfigService } from '../wechat-platform-config/wechat-platform-config.service';
import { WechatPayService } from '../payments/wechat-pay.service';
import { AssistantAdminService } from './assistant-admin.service';
import {
  CreateAssistantOrderDto,
  ListAdminAssistantOrdersQueryDto,
} from './assistant-admin.dto';

const WEBSITE_PUBLIC_ORIGIN =
  process.env.WEBSITE_PUBLIC_ORIGIN || ['https:', '', 'lunails.cn'].join('/');

const MAX_SELF_REISSUE_COUNT = 2;
const DEFAULT_DELIVERY_HOURS = 4;
const DEFAULT_DELIVERY_MAX_OPENS = 5;
const SMS_CODE_TTL_MS = 5 * 60 * 1000;
const SMS_COOLDOWN_MS = 60 * 1000;
const SMS_HOURLY_LIMIT = 8;
const SESSION_TTL_MS = 2 * 60 * 60 * 1000;

interface AdminActor {
  id?: number;
  username?: string;
  realName?: string;
}

function parsePriceToCents(priceRaw: string): number {
  const cleaned = String(priceRaw || '')
    .replace(/[¥￥元,\s]/g, '')
    .trim();
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) {
    return 0;
  }
  return Math.round(num * 100);
}

function maskPhone(phone: string): string {
  return phone.length === 11
    ? `${phone.slice(0, 3)}****${phone.slice(7)}`
    : phone;
}

function normalizeSemver(version?: string | null): [number, number, number] | null {
  const raw = String(version ?? '').trim().replace(/^v/i, '');
  const match = raw.match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  if (!match) return null;
  return [
    parseInt(match[1] || '0', 10),
    parseInt(match[2] || '0', 10),
    parseInt(match[3] || '0', 10),
  ];
}

function compareSemver(a?: string | null, b?: string | null): number {
  const pa = normalizeSemver(a);
  const pb = normalizeSemver(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0;
}

function parseFirstChangelog(raw?: string | null): string {
  if (!raw) return '';
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return '';
    const first = parsed.find((item) => String(item ?? '').trim().length > 0);
    return first ? String(first).trim() : '';
  } catch {
    return '';
  }
}

function computeLinkStatus(
  link: {
    revokedAt: Date | null;
    expiresAt: Date;
    openCount: number;
    maxOpens: number;
  } | null,
  now = new Date(),
): 'active' | 'expired' | 'exhausted' | 'revoked' | 'none' {
  if (!link) return 'none';
  if (link.revokedAt) return 'revoked';
  if (link.expiresAt.getTime() <= now.getTime()) return 'expired';
  if (link.openCount >= link.maxOpens) return 'exhausted';
  return 'active';
}

@Injectable()
export class AssistantOrdersService {
  private readonly logger = new Logger(AssistantOrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly smsService: SmsService,
    private readonly assistantAdminService: AssistantAdminService,
    @Optional()
    private readonly platformConfig?: WechatPlatformConfigService,
    @Optional()
    private readonly wechatPay?: WechatPayService,
  ) {}

  private buildDeliveryUrl(token: string): string {
    return `${WEBSITE_PUBLIC_ORIGIN.replace(/\/+$/, '')}/assistant/deliver/${token}`;
  }

  private getSessionSecret(): string {
    return (
      this.config.get<string>('JWT_SECRET') ||
      this.config.get<string>('APP_SECRET') ||
      'onlynail-assistant-order-session-secret'
    );
  }

  private signBuyerSession(phone: string): {
    token: string;
    expiresAt: string;
  } {
    const exp = Date.now() + SESSION_TTL_MS;
    const payload = Buffer.from(
      JSON.stringify({ phone, purpose: 'assistant_orders', exp }),
      'utf8',
    ).toString('base64url');
    const sig = createHmac('sha256', this.getSessionSecret())
      .update(payload)
      .digest('base64url');
    return {
      token: `${payload}.${sig}`,
      expiresAt: new Date(exp).toISOString(),
    };
  }

  private verifyBuyerSession(rawToken?: string): string {
    const token = String(rawToken || '')
      .replace(/^Bearer\s+/i, '')
      .trim();
    if (!token || !token.includes('.')) {
      throw new UnauthorizedException('请先通过手机号验证码登录查单');
    }
    const [payload, sig] = token.split('.');
    if (!payload || !sig) {
      throw new UnauthorizedException('查单凭证无效，请重新验证手机号');
    }
    const expectedSig = createHmac('sha256', this.getSessionSecret())
      .update(payload)
      .digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new UnauthorizedException('查单凭证校验失败，请重新验证手机号');
    }
    let parsed: { phone?: string; purpose?: string; exp?: number };
    try {
      parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    } catch {
      throw new UnauthorizedException('查单凭证格式错误');
    }
    if (
      parsed.purpose !== 'assistant_orders' ||
      !parsed.phone ||
      !parsed.exp ||
      parsed.exp <= Date.now()
    ) {
      throw new UnauthorizedException('查单会话已过期，请重新验证手机号');
    }
    return parsed.phone;
  }

  private normalizePhone(raw: string): string {
    const phone = String(raw || '').trim();
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      throw new BadRequestException('请输入正确的 11 位中国大陆手机号');
    }
    return phone;
  }

  // ==================== 下单与微信支付 ====================

  async createOrder(dto: CreateAssistantOrderDto, clientIp: string) {
    const phone = this.normalizePhone(dto.phone);
    if (!dto.agreedRefundPolicy) {
      throw new BadRequestException('请先阅读并勾选同意虚拟技能包退款规则');
    }

    const pkg = await this.prisma.assistantSkillPackage.findUnique({
      where: { id: dto.packageId },
    });
    if (!pkg || !pkg.isListed) {
      throw new NotFoundException('所选技能包不存在或已下架');
    }

    const amountCents = parsePriceToCents(pkg.price);
    if (amountCents <= 0) {
      throw new BadRequestException('该技能包暂未配置有效售价');
    }

    if (!pkg.deliveryUrl && !pkg.deliveryQrUrl) {
      throw new BadRequestException(
        `技能包「${pkg.name}」暂未配置交付源链接，请稍后再试或联系客服`,
      );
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
          '微信支付尚未完成配置，请稍后重试或选择闲鱼渠道购买',
        );
      }
      if (!this.wechatPay) {
        throw new ServiceUnavailableException('微信支付服务暂不可用');
      }
    }

    const requestedTradeType = dto.tradeType === 'h5' ? 'h5' : 'native';
    const orderNo = `AST${Date.now()}${randomBytes(3).toString('hex').toUpperCase()}`;
    const now = new Date();
    const version = pkg.version || 'v1.0';

    const order = await this.prisma.assistantOrder.create({
      data: {
        orderNo,
        packageId: pkg.id,
        packageName: pkg.name,
        packageVersion: version,
        phone,
        amountCents,
        channel: 'wechat',
        tradeType: requestedTradeType,
        status: 'pending',
        agreedRefundPolicyAt: now,
        payPayloadJson: mockEnabled
          ? JSON.stringify({
              mock: true,
              tradeType: requestedTradeType,
              codeUrl: `weixin://wxpay/bizpayurl?pr=MOCK_${orderNo}`,
            })
          : null,
      },
    });

    if (mockEnabled) {
      return {
        orderNo: order.orderNo,
        amountCents: order.amountCents,
        amount: order.amountCents / 100,
        packageId: pkg.id,
        packageName: pkg.name,
        version,
        tradeType: 'native' as const,
        codeUrl: `weixin://wxpay/bizpayurl?pr=MOCK_${orderNo}`,
        mock: true,
      };
    }

    const description = `OnlyNail美甲师AI技能包-${pkg.name}`.slice(0, 127);

    try {
      let resolvedTradeType: 'native' | 'h5' = requestedTradeType;
      let codeUrl: string | undefined;
      let h5Url: string | undefined;
      let fallbackNotice: string | undefined;

      if (requestedTradeType === 'h5') {
        try {
          const h5Res = await this.wechatPay!.createH5Payment({
            paymentNo: order.orderNo,
            amountCents: order.amountCents,
            description,
            payerClientIp: clientIp || '127.0.0.1',
            wapUrl: WEBSITE_PUBLIC_ORIGIN,
            wapName: 'OnlyNail美甲师助手',
          });
          h5Url = h5Res.h5Url;
          resolvedTradeType = 'h5';
        } catch (h5Err) {
          this.logger.warn(
            `微信H5支付下单失败，自动回退至Native扫码支付（${order.orderNo}）：${
              h5Err instanceof Error ? h5Err.message : String(h5Err)
            }`,
          );
          const nativeRes = await this.wechatPay!.createNativePayment({
            paymentNo: order.orderNo,
            amountCents: order.amountCents,
            description,
          });
          codeUrl = nativeRes.codeUrl;
          resolvedTradeType = 'native';
          fallbackNotice = '当前商户未开通 H5 直跳，已自动切换为微信支付二维码（可长按/截图扫码完成支付）';
        }
      } else {
        const nativeRes = await this.wechatPay!.createNativePayment({
          paymentNo: order.orderNo,
          amountCents: order.amountCents,
          description,
        });
        codeUrl = nativeRes.codeUrl;
        resolvedTradeType = 'native';
      }

      await this.prisma.assistantOrder.update({
        where: { id: order.id },
        data: {
          tradeType: resolvedTradeType,
          payPayloadJson: JSON.stringify({
            tradeType: resolvedTradeType,
            ...(codeUrl ? { codeUrl } : {}),
            ...(h5Url ? { h5Url } : {}),
          }),
        },
      });

      return {
        orderNo: order.orderNo,
        amountCents: order.amountCents,
        amount: order.amountCents / 100,
        packageId: pkg.id,
        packageName: pkg.name,
        version,
        tradeType: resolvedTradeType,
        ...(codeUrl ? { codeUrl } : {}),
        ...(h5Url ? { h5Url } : {}),
        ...(fallbackNotice ? { fallbackNotice } : {}),
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : '微信支付下单失败';
      await this.prisma.assistantOrder.update({
        where: { id: order.id },
        data: { status: 'failed', payPayloadJson: JSON.stringify({ error: msg }) },
      });
      throw error;
    }
  }

  /**
   * 处理微信支付异步回调（由 PaymentsService.handleWechatPaymentNotification 按 AST 前缀路由调用）。
   */
  async handleWechatPaidNotification(transaction: {
    out_trade_no?: string;
    transaction_id?: string;
    amount?: { total?: number; payer_total?: number };
  }) {
    const orderNo = String(transaction.out_trade_no || '').trim();
    const order = await this.prisma.assistantOrder.findUnique({
      where: { orderNo },
    });
    if (!order) {
      throw new NotFoundException('技能包订单不存在');
    }
    if (transaction.amount?.total !== order.amountCents) {
      throw new BadRequestException('微信支付回调金额与订单金额不匹配');
    }
    if (!transaction.transaction_id) {
      throw new BadRequestException('微信支付交易号缺失');
    }
    await this.confirmOrderPaid(order.orderNo, transaction.transaction_id);
    return { code: 'SUCCESS', message: '成功' };
  }

  /**
   * 幂等确认订单支付成功，自动生成 4 小时/3 次专属交付链接并发送短信。
   */
  async confirmOrderPaid(orderNo: string, providerTradeNo: string) {
    const existing = await this.prisma.assistantOrder.findUnique({
      where: { orderNo },
      include: { skillPackage: true, deliveryLink: true },
    });
    if (!existing) {
      throw new NotFoundException('订单不存在');
    }
    if (existing.status === 'paid' && existing.deliveryLink) {
      return existing;
    }
    if (existing.status !== 'pending') {
      return existing;
    }

    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + DEFAULT_DELIVERY_HOURS * 60 * 60 * 1000,
    );
    const token = randomBytes(24).toString('base64url');
    const pkg = existing.skillPackage;

    const updatedOrder = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.assistantOrder.updateMany({
        where: { id: existing.id, status: 'pending' },
        data: {
          status: 'paid',
          providerTradeNo,
          paidAt: now,
        },
      });
      if (claimed.count !== 1) {
        return tx.assistantOrder.findUniqueOrThrow({
          where: { id: existing.id },
          include: { skillPackage: true, deliveryLink: true },
        });
      }

      const link = await tx.assistantDeliveryLink.create({
        data: {
          token,
          tier: 'package',
          packageId: pkg.id,
          packageName: pkg.name,
          sourceUrlSnapshot: pkg.deliveryUrl || null,
          sourceVersionSnapshot: pkg.version || existing.packageVersion || 'v1.0',
          orderNote: `官网微信支付:${orderNo} | 手机:${maskPhone(existing.phone)}`,
          maxOpens: DEFAULT_DELIVERY_MAX_OPENS,
          openCount: 0,
          expiresAt,
          createdByAdminName: '官网微信支付自动发货',
        },
      });

      return tx.assistantOrder.update({
        where: { id: existing.id },
        data: { deliveryLinkId: link.id },
        include: { skillPackage: true, deliveryLink: true },
      });
    });

    // 官网微信支付下单成功后，自动按填写手机号为对应小程序美甲师账号激活 1 年最高版会员（不可累加，未注册时不阻断发货）
    if (updatedOrder.deliveryLink) {
      try {
        await this.assistantAdminService.grantAssistantGiftVipByPhone({
          phone: updatedOrder.phone,
          deliveryLinkId: updatedOrder.deliveryLink.id,
          orderNo: updatedOrder.orderNo,
          packageName: updatedOrder.packageName,
          source: 'wechat_order',
        });
      } catch (vipErr) {
        this.logger.warn(
          `订单 ${updatedOrder.orderNo} 自动激活赠品会员跳过：${
            vipErr instanceof Error ? vipErr.message : String(vipErr)
          }`,
        );
      }
    }

    if (updatedOrder.deliveryLink && !updatedOrder.smsSentAt) {
      const deliveryUrl = this.buildDeliveryUrl(updatedOrder.deliveryLink.token);
      try {
        const smsRes = await this.smsService.sendDeliveryLinkSms(
          updatedOrder.phone,
          {
            packageName: updatedOrder.packageName,
            deliveryUrl,
            expiresHours: DEFAULT_DELIVERY_HOURS,
          },
        );
        await this.prisma.assistantOrder.update({
          where: { id: updatedOrder.id },
          data: smsRes.sent
            ? { smsSentAt: new Date(), smsError: null }
            : { smsError: smsRes.error || '短信发送未完成' },
        });
      } catch (err) {
        await this.prisma.assistantOrder.update({
          where: { id: updatedOrder.id },
          data: {
            smsError: err instanceof Error ? err.message : '短信发送异常',
          },
        });
      }
    }

    return this.prisma.assistantOrder.findUniqueOrThrow({
      where: { id: updatedOrder.id },
      include: { skillPackage: true, deliveryLink: true },
    });
  }

  /**
   * 仅开发环境 mock 支付确认（生产环境强制禁止）。
   */
  async confirmMockOrder(orderNo: string, phoneRaw: string) {
    if (
      this.config.get('NODE_ENV') === 'production' ||
      this.config.get('PAYMENT_PROVIDER') !== 'mock'
    ) {
      throw new ForbiddenException('当前环境禁止调用模拟支付确认接口');
    }
    const phone = this.normalizePhone(phoneRaw);
    const order = await this.prisma.assistantOrder.findUnique({
      where: { orderNo },
    });
    if (!order || order.phone !== phone) {
      throw new NotFoundException('订单不存在');
    }
    await this.confirmOrderPaid(orderNo, `MOCK_AST_${Date.now()}`);
    return this.getOrderStatus(orderNo, phone);
  }

  /**
   * 轮询支付状态（需同时匹配 orderNo 与下单手机号）。
   * 若本地仍为 pending，主动调用微信查单接口兜底，确保支付成功即刻返回交付链接与导入二维码。
   */
  async getOrderStatus(orderNo: string, phoneRaw: string) {
    const phone = this.normalizePhone(phoneRaw);
    let order = await this.prisma.assistantOrder.findUnique({
      where: { orderNo: String(orderNo || '').trim() },
      include: { skillPackage: true, deliveryLink: true },
    });
    if (!order || order.phone !== phone) {
      throw new NotFoundException('订单不存在或手机号不匹配');
    }

    let payloadObj: { mock?: boolean } | null = null;
    try {
      payloadObj = order.payPayloadJson ? JSON.parse(order.payPayloadJson) : null;
    } catch {}

    if (
      order.status === 'pending' &&
      !payloadObj?.mock &&
      this.wechatPay &&
      this.platformConfig
    ) {
      try {
        const tx = await this.wechatPay.queryTransactionByOutTradeNo(order.orderNo);
        if (
          tx.trade_state === 'SUCCESS' &&
          tx.transaction_id &&
          tx.amount?.total === order.amountCents
        ) {
          order = await this.confirmOrderPaid(order.orderNo, tx.transaction_id);
        } else if (
          tx.trade_state &&
          ['CLOSED', 'REVOKED', 'PAYERROR'].includes(tx.trade_state)
        ) {
          order = await this.prisma.assistantOrder.update({
            where: { id: order.id },
            data: { status: 'closed' },
            include: { skillPackage: true, deliveryLink: true },
          });
        }
      } catch {
        // 网络抖动时保留当前状态，交由前端下一次轮询或微信异步回调
      }
    }

    const paid = order.status === 'paid';
    const link = order.deliveryLink;
    const deliveryUrl = link ? this.buildDeliveryUrl(link.token) : null;
    const shareUrl =
      paid && link
        ? link.sourceUrlSnapshot || order.skillPackage.deliveryUrl || ''
        : '';

    let vipActivation: {
      status: 'activated' | 'already_claimed' | 'pending_registration';
      maskedPhone: string;
      planName?: string;
      expiredAt?: string | null;
      message: string;
    } | undefined;

    if (paid && link) {
      const linkStatus = await this.assistantAdminService.getDeliveryVipActivationStatus(link.id);
      if (linkStatus.claimed) {
        vipActivation = {
          status: 'activated',
          maskedPhone: linkStatus.maskedPhone || maskPhone(order.phone),
          planName: linkStatus.planName,
          expiredAt: linkStatus.expiredAt,
          message: `已自动为 ${linkStatus.maskedPhone || maskPhone(order.phone)} 开通 1 年「${linkStatus.planName}」`,
        };
      } else {
        const tech = await this.prisma.technician.findUnique({
          where: { phone: order.phone },
          include: { subscription: { include: { plan: true } } },
        });
        if (tech && !tech.isDemo) {
          const prior = await this.prisma.subscriptionChange.findFirst({
            where: { technicianId: tech.id, reason: 'assistant_gift_vip' },
          });
          if (prior) {
            vipActivation = {
              status: 'already_claimed',
              maskedPhone: maskPhone(order.phone),
              planName: tech.subscription?.plan?.name || '最高版会员',
              expiredAt: tech.subscription?.expiredAt?.toISOString() || null,
              message: `手机号 ${maskPhone(order.phone)} 已领取过赠品 1 年最高版会员（不可累加），当前会员持续有效。`,
            };
          }
        }
        if (!vipActivation) {
          vipActivation = {
            status: 'pending_registration',
            maskedPhone: maskPhone(order.phone),
            message: `已自动登记 ${maskPhone(order.phone)} 至待发会员名单；使用该手机号注册并登录 OnlyNail 小程序后，系统将自动下发 1 年最高版会员，无需再次申请。`,
          };
        }
      }
    }

    return {
      orderNo: order.orderNo,
      status: order.status,
      paid,
      amountCents: order.amountCents,
      amount: order.amountCents / 100,
      packageId: order.packageId,
      packageName: order.packageName,
      version: link?.sourceVersionSnapshot || order.packageVersion || 'v1.0',
      paidAt: order.paidAt?.toISOString() || null,
      smsSent: Boolean(order.smsSentAt),
      smsSentAt: order.smsSentAt?.toISOString() || null,
      smsError: order.smsError || null,
      ...(vipActivation ? { vipActivation } : {}),
      ...(paid && link
        ? {
            delivery: {
              token: link.token,
              deliveryUrl,
              expiresAt: link.expiresAt.toISOString(),
              maxOpens: link.maxOpens,
              openCount: link.openCount,
              status: computeLinkStatus(link),
              shareUrl,
              shareQrUrl: order.skillPackage.deliveryQrUrl || '',
              installGuide: order.skillPackage.installGuide || '',
            },
          }
        : {}),
    };
  }

  // ==================== 手机号 + 短信验证码查单 ====================

  async sendOrderLookupSms(phoneRaw: string) {
    const phone = this.normalizePhone(phoneRaw);
    const now = new Date();
    const rateKey = `assistant_orders_sms:${phone}`;
    const existingRate = await this.prisma.authVerificationRateLimit.findUnique({
      where: { key: rateKey },
    });

    if (existingRate && existingRate.resetAt > now) {
      if (existingRate.count >= SMS_HOURLY_LIMIT) {
        throw new BadRequestException('短信发送过于频繁，请 1 小时后再试');
      }
      const elapsed = now.getTime() - existingRate.updatedAt.getTime();
      if (elapsed < SMS_COOLDOWN_MS) {
        const waitSec = Math.ceil((SMS_COOLDOWN_MS - elapsed) / 1000);
        throw new BadRequestException(`请 ${waitSec} 秒后再重新获取验证码`);
      }
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const codeHash = createHash('sha256')
      .update(`${phone}:${code}:assistant_orders`)
      .digest('hex');
    const codeKey = `assistant_orders_code:${phone}`;
    const expiresAt = new Date(now.getTime() + SMS_CODE_TTL_MS);

    await this.prisma.authVerificationCode.upsert({
      where: { key: codeKey },
      create: { key: codeKey, codeHash, expiresAt, attempts: 0 },
      update: { codeHash, expiresAt, attempts: 0 },
    });

    const resetAt =
      existingRate && existingRate.resetAt > now
        ? existingRate.resetAt
        : new Date(now.getTime() + 60 * 60 * 1000);
    await this.prisma.authVerificationRateLimit.upsert({
      where: { key: rateKey },
      create: { key: rateKey, count: 1, resetAt },
      update: {
        count:
          existingRate && existingRate.resetAt > now ? existingRate.count + 1 : 1,
        resetAt,
      },
    });

    await this.smsService.sendVerificationCode(phone, code, '美甲师助手查单');

    const isDev = this.config.get('NODE_ENV') !== 'production';
    const smsProvider = this.config.get<string>('SMS_PROVIDER', '').trim();
    return {
      sent: true,
      maskedPhone: maskPhone(phone),
      expiresInSeconds: Math.floor(SMS_CODE_TTL_MS / 1000),
      ...(isDev && !smsProvider ? { devCode: code } : {}),
    };
  }

  async verifyOrderLookupSms(phoneRaw: string, codeRaw: string) {
    const phone = this.normalizePhone(phoneRaw);
    const code = String(codeRaw || '').trim();
    if (!/^\d{6}$/.test(code)) {
      throw new BadRequestException('请输入 6 位数字短信验证码');
    }

    const codeKey = `assistant_orders_code:${phone}`;
    const record = await this.prisma.authVerificationCode.findUnique({
      where: { key: codeKey },
    });
    const now = new Date();
    if (!record || record.expiresAt <= now) {
      throw new BadRequestException('验证码已过期或不存在，请重新获取');
    }
    if (record.attempts >= 5) {
      throw new BadRequestException('验证码错误次数过多，请重新获取');
    }

    const expectedHash = createHash('sha256')
      .update(`${phone}:${code}:assistant_orders`)
      .digest('hex');
    if (expectedHash !== record.codeHash) {
      await this.prisma.authVerificationCode.update({
        where: { key: codeKey },
        data: { attempts: { increment: 1 } },
      });
      throw new BadRequestException('短信验证码不正确，请重新输入');
    }

    await this.prisma.authVerificationCode.delete({ where: { key: codeKey } });
    const session = this.signBuyerSession(phone);

    return {
      sessionToken: session.token,
      expiresAt: session.expiresAt,
      phone: maskPhone(phone),
    };
  }

  /**
   * 凭微信支付交易单号（providerTradeNo）或商户订单号（orderNo）免短信查单。
   * 校验通过后签发买家查单会话，复用于订单列表、自助重发链接与退款申请。
   */
  async lookupOrderByTradeNo(tradeNoRaw: string) {
    const tradeNo = String(tradeNoRaw || '').trim();
    if (tradeNo.length < 8 || tradeNo.length > 64) {
      throw new BadRequestException(
        '请输入正确的微信支付交易单号或商户单号（可在微信账单详情中复制）',
      );
    }

    const order = await this.prisma.assistantOrder.findFirst({
      where: {
        status: { in: ['paid', 'refund_pending', 'refunded'] },
        OR: [{ providerTradeNo: tradeNo }, { orderNo: tradeNo }],
      },
    });
    if (!order) {
      throw new NotFoundException(
        '未找到对应的已支付微信订单，请核对微信账单中的「交易单号」或「商户单号」',
      );
    }

    const session = this.signBuyerSession(order.phone);
    return {
      sessionToken: session.token,
      expiresAt: session.expiresAt,
      phone: maskPhone(order.phone),
      matchedOrderNo: order.orderNo,
    };
  }

  async listBuyerOrders(sessionToken?: string) {
    const phone = this.verifyBuyerSession(sessionToken);
    const rows = await this.prisma.assistantOrder.findMany({
      where: {
        phone,
        status: { in: ['paid', 'refund_pending', 'refunded'] },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: {
        deliveryLink: true,
        skillPackage: {
          select: {
            id: true,
            name: true,
            version: true,
            stage: true,
            changelogJson: true,
          },
        },
      },
    });

    const paidPackageCounts = new Map<number, number>();
    for (const row of rows) {
      if (row.status === 'paid') {
        paidPackageCounts.set(
          row.packageId,
          (paidPackageCounts.get(row.packageId) || 0) + 1,
        );
      }
    }

    const now = new Date();
    return {
      phone: maskPhone(phone),
      orders: rows.map((row) => {
        const linkStatus = computeLinkStatus(row.deliveryLink, now);
        const openCount = row.deliveryLink?.openCount ?? 0;
        const maxOpens = row.deliveryLink?.maxOpens ?? DEFAULT_DELIVERY_MAX_OPENS;
        const purchasedVersion =
          row.deliveryLink?.sourceVersionSnapshot ||
          row.packageVersion ||
          row.skillPackage?.version ||
          'v1.0';
        const latestVersion = row.skillPackage?.version || purchasedVersion;
        const hasUpdate =
          row.status === 'paid' &&
          Boolean(row.skillPackage?.version) &&
          compareSemver(row.skillPackage?.version, purchasedVersion) > 0;
        const latestReleaseNotes = hasUpdate
          ? parseFirstChangelog(row.skillPackage?.changelogJson)
          : '';
        const isDuplicatePackage =
          row.status === 'paid' && (paidPackageCounts.get(row.packageId) || 0) >= 2;
        const canReissue =
          row.status === 'paid' &&
          linkStatus !== 'revoked' &&
          (linkStatus === 'expired' || linkStatus === 'exhausted' || hasUpdate) &&
          row.reissueCount < MAX_SELF_REISSUE_COUNT;
        const canRequestRefund =
          row.status === 'paid' && (openCount === 0 || isDuplicatePackage);

        let refundEligibilityNote = '';
        if (row.status === 'refunded') {
          refundEligibilityNote = '已完成原路退款';
        } else if (row.status === 'refund_pending') {
          refundEligibilityNote = '退款申请已提交，客服审核后将原路退回微信支付账户';
        } else if (openCount === 0) {
          refundEligibilityNote = '交付链接尚未打开，支持申请原路全额退款';
        } else if (isDuplicatePackage) {
          refundEligibilityNote = '检测到同款技能包重复购买，可申请退回其中一笔';
        } else {
          refundEligibilityNote =
            '交付链接已打开/导入，按虚拟资料规则不支持自助退款（如有异常请联系客服）';
        }

        return {
          orderNo: row.orderNo,
          packageId: row.packageId,
          packageName: row.packageName,
          version: purchasedVersion,
          hasUpdate,
          latestVersion,
          latestReleaseNotes,
          stage: row.skillPackage?.stage || '',
          amountCents: row.amountCents,
          amount: row.amountCents / 100,
          status: row.status,
          paidAt: row.paidAt?.toISOString() || null,
          createdAt: row.createdAt.toISOString(),
          reissueCount: row.reissueCount,
          maxReissueCount: MAX_SELF_REISSUE_COUNT,
          remainingReissues: Math.max(0, MAX_SELF_REISSUE_COUNT - row.reissueCount),
          canReissue,
          canRequestRefund,
          isDuplicatePackage,
          refundEligibilityNote,
          refundReason: row.refundReason || null,
          refundRequestedAt: row.refundRequestedAt?.toISOString() || null,
          refundedAt: row.refundedAt?.toISOString() || null,
          delivery: row.deliveryLink
            ? {
                token: row.deliveryLink.token,
                deliveryUrl: this.buildDeliveryUrl(row.deliveryLink.token),
                status: linkStatus,
                openCount,
                maxOpens,
                expiresAt: row.deliveryLink.expiresAt.toISOString(),
              }
            : null,
        };
      }),
    };
  }

  async reissueBuyerDeliveryLink(sessionToken: string | undefined, orderNo: string) {
    const phone = this.verifyBuyerSession(sessionToken);
    const order = await this.prisma.assistantOrder.findUnique({
      where: { orderNo: String(orderNo || '').trim() },
      include: { skillPackage: true, deliveryLink: true },
    });
    if (!order || order.phone !== phone) {
      throw new NotFoundException('订单不存在');
    }
    if (order.status !== 'paid') {
      throw new BadRequestException('仅已支付订单支持重新获取交付链接');
    }
    if (order.reissueCount >= MAX_SELF_REISSUE_COUNT) {
      throw new BadRequestException(
        `该订单自助重发次数已达上限（最多 ${MAX_SELF_REISSUE_COUNT} 次），请联系客服处理`,
      );
    }

    const now = new Date();
    const currentStatus = computeLinkStatus(order.deliveryLink, now);
    const pkg = order.skillPackage;
    const currentSnapshotVersion =
      order.deliveryLink?.sourceVersionSnapshot || order.packageVersion || pkg.version || 'v1.0';
    const hasUpdate =
      Boolean(pkg.version) && compareSemver(pkg.version, currentSnapshotVersion) > 0;

    if (currentStatus === 'revoked') {
      throw new BadRequestException('该订单交付链接已作废，请联系客服核实');
    }
    if (currentStatus === 'active' && !hasUpdate) {
      throw new BadRequestException('当前交付链接仍在有效期内，请直接打开使用');
    }

    if (!pkg.deliveryUrl && !pkg.deliveryQrUrl) {
      throw new BadRequestException('该技能包暂未配置最新导入链接，请联系客服');
    }

    const token = randomBytes(24).toString('base64url');
    const expiresAt = new Date(
      now.getTime() + DEFAULT_DELIVERY_HOURS * 60 * 60 * 1000,
    );

    const updated = await this.prisma.$transaction(async (tx) => {
      if (order.deliveryLinkId && currentStatus === 'active') {
        await tx.assistantDeliveryLink.updateMany({
          where: { id: order.deliveryLinkId, revokedAt: null },
          data: { revokedAt: now },
        });
      }
      const nextLink = await tx.assistantDeliveryLink.create({
        data: {
          token,
          tier: 'package',
          packageId: pkg.id,
          packageName: pkg.name,
          sourceUrlSnapshot: pkg.deliveryUrl || null,
          sourceVersionSnapshot: pkg.version || order.packageVersion || 'v1.0',
          orderNote: `买家自助重发:${order.orderNo} (第${order.reissueCount + 1}次${hasUpdate ? '·新版升级' : ''})`,
          maxOpens: DEFAULT_DELIVERY_MAX_OPENS,
          openCount: 0,
          expiresAt,
          createdByAdminName: '买家手机号自助重发',
        },
      });
      return tx.assistantOrder.update({
        where: { id: order.id },
        data: {
          deliveryLinkId: nextLink.id,
          reissueCount: { increment: 1 },
        },
        include: { deliveryLink: true },
      });
    });

    const deliveryUrl = this.buildDeliveryUrl(updated.deliveryLink!.token);
    try {
      await this.smsService.sendDeliveryLinkSms(order.phone, {
        packageName: order.packageName,
        deliveryUrl,
        expiresHours: DEFAULT_DELIVERY_HOURS,
      });
    } catch {
      // 非阻塞
    }

    return {
      orderNo: updated.orderNo,
      reissueCount: updated.reissueCount,
      remainingReissues: Math.max(0, MAX_SELF_REISSUE_COUNT - updated.reissueCount),
      delivery: {
        token: updated.deliveryLink!.token,
        deliveryUrl,
        status: 'active' as const,
        openCount: 0,
        maxOpens: updated.deliveryLink!.maxOpens,
        expiresAt: updated.deliveryLink!.expiresAt.toISOString(),
      },
    };
  }

  async requestBuyerRefund(
    sessionToken: string | undefined,
    orderNo: string,
    reason?: string,
  ) {
    const phone = this.verifyBuyerSession(sessionToken);
    const order = await this.prisma.assistantOrder.findUnique({
      where: { orderNo: String(orderNo || '').trim() },
      include: { deliveryLink: true },
    });
    if (!order || order.phone !== phone) {
      throw new NotFoundException('订单不存在');
    }
    if (order.status === 'refund_pending') {
      return { orderNo: order.orderNo, status: 'refund_pending', message: '退款申请已提交，请等待后台原路退回' };
    }
    if (order.status === 'refunded') {
      throw new BadRequestException('该订单已完成退款');
    }
    if (order.status !== 'paid') {
      throw new BadRequestException('仅已支付订单可申请退款');
    }

    const openCount = order.deliveryLink?.openCount ?? 0;
    const duplicateCount = await this.prisma.assistantOrder.count({
      where: { phone, packageId: order.packageId, status: 'paid' },
    });
    const isDuplicate = duplicateCount >= 2;

    if (openCount > 0 && !isDuplicate) {
      throw new BadRequestException(
        '该订单交付链接已打开/导入，根据虚拟商品退款规则不支持自助退款；如遇导入异常请联系客服处理',
      );
    }

    const now = new Date();
    const resolvedReason =
      String(reason || '').trim() ||
      (isDuplicate ? '重复购买同款技能包申请退一笔' : '未打开交付链接申请原路退款');

    await this.prisma.$transaction(async (tx) => {
      await tx.assistantOrder.update({
        where: { id: order.id },
        data: {
          status: 'refund_pending',
          refundRequestedAt: now,
          refundReason: resolvedReason.slice(0, 200),
        },
      });
      if (order.deliveryLinkId) {
        await tx.assistantDeliveryLink.updateMany({
          where: { id: order.deliveryLinkId, revokedAt: null },
          data: { revokedAt: now },
        });
      }
    });

    return {
      orderNo: order.orderNo,
      status: 'refund_pending',
      message: '退款申请已提交并已作废交付链接，审核后将原路退回至您的微信支付账户',
    };
  }

  // ==================== 超管后台：订单列表与原路退款 ====================

  async listAdminOrders(query: ListAdminAssistantOrdersQueryDto) {
    const take = Math.min(Math.max(Number(query.limit) || 100, 1), 200);
    const status = String(query.status || '').trim();
    const keyword = String(query.keyword || '').trim();

    const where: any = {};
    if (status && status !== 'all') {
      where.status = status;
    }
    if (keyword) {
      where.OR = [
        { orderNo: { contains: keyword } },
        { phone: { contains: keyword } },
        { packageName: { contains: keyword } },
      ];
    }

    const [rows, paidAgg, pendingRefundCount, refundedCount] = await Promise.all([
      this.prisma.assistantOrder.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take,
        include: {
          deliveryLink: true,
          skillPackage: {
            select: { id: true, name: true, version: true, stage: true },
          },
        },
      }),
      this.prisma.assistantOrder.aggregate({
        where: { status: 'paid' },
        _count: { id: true },
        _sum: { amountCents: true },
      }),
      this.prisma.assistantOrder.count({
        where: { status: 'refund_pending' },
      }),
      this.prisma.assistantOrder.count({
        where: { status: 'refunded' },
      }),
    ]);

    const now = new Date();
    return {
      summary: {
        paidCount: paidAgg._count.id || 0,
        paidRevenueCents: paidAgg._sum.amountCents || 0,
        pendingRefundCount,
        refundedCount,
      },
      items: rows.map((row) => ({
        id: row.id,
        orderNo: row.orderNo,
        packageId: row.packageId,
        packageName: row.packageName,
        packageVersion: row.packageVersion,
        stage: row.skillPackage?.stage || '',
        phone: row.phone,
        amountCents: row.amountCents,
        amount: row.amountCents / 100,
        channel: row.channel,
        tradeType: row.tradeType,
        status: row.status,
        providerTradeNo: row.providerTradeNo,
        reissueCount: row.reissueCount,
        smsSentAt: row.smsSentAt?.toISOString() || null,
        smsError: row.smsError || null,
        paidAt: row.paidAt?.toISOString() || null,
        refundNo: row.refundNo,
        providerRefundId: row.providerRefundId,
        refundAmountCents: row.refundAmountCents,
        refundReason: row.refundReason,
        refundRequestedAt: row.refundRequestedAt?.toISOString() || null,
        refundedAt: row.refundedAt?.toISOString() || null,
        refundedByAdminName: row.refundedByAdminName,
        createdAt: row.createdAt.toISOString(),
        deliveryLink: row.deliveryLink
          ? {
              id: row.deliveryLink.id,
              token: row.deliveryLink.token,
              deliveryUrl: this.buildDeliveryUrl(row.deliveryLink.token),
              status: computeLinkStatus(row.deliveryLink, now),
              openCount: row.deliveryLink.openCount,
              maxOpens: row.deliveryLink.maxOpens,
              expiresAt: row.deliveryLink.expiresAt.toISOString(),
            }
          : null,
      })),
    };
  }

  async adminRefundOrder(
    orderId: number,
    reasonRaw: string | undefined,
    adminUser?: AdminActor,
  ) {
    const order = await this.prisma.assistantOrder.findUnique({
      where: { id: orderId },
      include: { deliveryLink: true },
    });
    if (!order) {
      throw new NotFoundException('订单不存在');
    }
    if (order.status === 'refunded') {
      throw new BadRequestException('该订单已完成退款，无需重复操作');
    }
    if (order.status !== 'paid' && order.status !== 'refund_pending') {
      throw new BadRequestException('仅已支付或待退款状态的订单可执行原路退款');
    }

    const reason =
      String(reasonRaw || '').trim() ||
      order.refundReason ||
      '管理员确认原路退款';
    const refundNo = `ASTRF${Date.now()}${randomBytes(3).toString('hex').toUpperCase()}`;

    let payloadObj: { mock?: boolean } | null = null;
    try {
      payloadObj = order.payPayloadJson ? JSON.parse(order.payPayloadJson) : null;
    } catch {}

    let providerRefundId = `MOCK_RF_${refundNo}`;
    const isProd = this.config.get('NODE_ENV') === 'production';

    if (!payloadObj?.mock || isProd) {
      if (!this.wechatPay) {
        throw new ServiceUnavailableException('微信支付退款服务不可用');
      }
      const refundRes = await this.wechatPay.createRefund({
        outTradeNo: order.orderNo,
        outRefundNo: refundNo,
        refundCents: order.amountCents,
        totalCents: order.amountCents,
        reason,
      });
      providerRefundId = refundRes.refundId;
    }

    const now = new Date();
    const adminName = adminUser?.realName || adminUser?.username || '超管';

    const updated = await this.prisma.$transaction(async (tx) => {
      if (order.deliveryLinkId) {
        await tx.assistantDeliveryLink.updateMany({
          where: { id: order.deliveryLinkId, revokedAt: null },
          data: { revokedAt: now },
        });
      }
      const refundedOrder = await tx.assistantOrder.update({
        where: { id: order.id },
        data: {
          status: 'refunded',
          refundNo,
          providerRefundId,
          refundAmountCents: order.amountCents,
          refundReason: reason.slice(0, 200),
          refundedAt: now,
          refundedByAdminId: adminUser?.id ?? null,
          refundedByAdminName: adminName,
        },
      });
      await tx.assistantConfigChangeLog.create({
        data: {
          adminUserId: adminUser?.id ?? null,
          adminName,
          fieldKey: `order:${order.orderNo}:refund`,
          fieldLabel: `技能包订单退款「${order.packageName}」`,
          oldValue: `订单:${order.orderNo} | 金额:¥${(order.amountCents / 100).toFixed(2)} | 手机:${maskPhone(order.phone)}`,
          newValue: `已原路退款 | 退款单:${refundNo} | 原因:${reason}`,
        },
      });
      return refundedOrder;
    });

    return {
      id: updated.id,
      orderNo: updated.orderNo,
      status: updated.status,
      refundNo: updated.refundNo,
      providerRefundId: updated.providerRefundId,
      refundAmountCents: updated.refundAmountCents,
      refundedAt: updated.refundedAt?.toISOString() || null,
    };
  }
}
