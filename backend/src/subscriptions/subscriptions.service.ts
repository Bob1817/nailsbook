import { randomBytes } from 'crypto';
import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  OnModuleInit,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, Max, Min } from 'class-validator';
import {
  PLAN_TEMPLATES,
  calculateSubscriptionExpiry,
  calculateUpgradeProration,
  isPlanCurrentlyEffective,
  resolvePlanPricing,
} from './subscription-pricing.util';

export class CreateSubscriptionPlanDto {
  @ApiProperty({ description: '套餐名称', example: '基础版' })
  name: string;

  @ApiProperty({ description: '套餐代码', example: 'basic' })
  code: string;

  @ApiPropertyOptional({ description: '套餐模板代码', example: 'starter' })
  templateCode?: string;

  @ApiProperty({ description: '原价（元）', example: 99 })
  price: number;

  @ApiPropertyOptional({ description: '折扣价（元）', example: 69, nullable: true })
  discountPrice?: number | null;

  @ApiProperty({ description: '计费周期（free/monthly/quarterly/yearly/permanent）', example: 'monthly' })
  billingCycle: string;

  @ApiPropertyOptional({ description: '套餐生效开始时间' })
  effectiveStartAt?: string | null;

  @ApiPropertyOptional({ description: '套餐生效结束时间' })
  effectiveEndAt?: string | null;

  @ApiPropertyOptional({ description: '折扣生效开始时间' })
  discountStartAt?: string | null;

  @ApiPropertyOptional({ description: '折扣生效结束时间' })
  discountEndAt?: string | null;

  @ApiPropertyOptional({ description: '排序权重' })
  sortOrder?: number;

  @ApiPropertyOptional({ description: '最大客户数', example: 50 })
  maxCustomers?: number;

  @ApiPropertyOptional({ description: '每月最大预约数', example: 100 })
  maxMonthlyBookings?: number;

  @ApiPropertyOptional({ description: '最大作品数', example: 300 })
  maxWorks?: number;

  @ApiPropertyOptional({ description: '最大存储字节数', example: 5368709120 })
  maxStorageBytes?: number;

  @ApiPropertyOptional({ description: '每月最大宣传导出次数', example: 30 })
  maxMarketingExports?: number;

  @ApiPropertyOptional({ description: '每月赠送短信数', example: 30 })
  maxMonthlySms?: number;

  @ApiPropertyOptional({ description: '最大员工数', example: 1 })
  maxEmployees?: number;

  @ApiPropertyOptional({ description: '最大预约页面数', example: 1 })
  maxBookingPages?: number;

  @ApiPropertyOptional({ description: '适用经营阶段' })
  targetStage?: string;

  @ApiPropertyOptional({ description: '套餐说明' })
  description?: string;

  @ApiPropertyOptional({
    description: '功能列表',
    example: ['基础预约', '客户管理'],
  })
  features?: string[];

  @ApiPropertyOptional({ description: '状态', example: 'active' })
  status?: string;
}

export class UpdateTechnicianSubscriptionDto {
  @ApiProperty({ description: '套餐ID', example: 1 })
  @IsInt()
  planId: number;

  @ApiPropertyOptional({ description: '降级是否在当前周期结束后生效' })
  @IsOptional()
  @IsBoolean()
  applyAtPeriodEnd?: boolean;

  @ApiPropertyOptional({ description: '自定义到期时间（ISO 日期字符串，传 null 表示永久有效）', nullable: true })
  @IsOptional()
  @IsString()
  expiredAt?: string | null;

  @ApiPropertyOptional({ description: '超管调整备注/原因' })
  @IsOptional()
  @IsString()
  note?: string;
}

export class RedeemSubscriptionCodeDto {
  @ApiProperty({ description: '权益激活码', example: 'ON-A7K2-9M4P' })
  @IsString()
  @IsNotEmpty()
  code: string;
}

export class CreateRedeemCodesDto {
  @ApiProperty({ description: '目标套餐代码（starter / advanced / ultimate）', example: 'advanced' })
  @IsString()
  @IsNotEmpty()
  planCode: string;

  @ApiProperty({ description: '有效天数（1~3650）', example: 30 })
  @IsInt()
  @Min(1)
  @Max(3650)
  durationDays: number;

  @ApiPropertyOptional({ description: '批量生成数量（1~50，默认 1）', default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  count?: number;

  @ApiPropertyOptional({ description: '单个激活码最大可用人数（默认 1）', default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  maxUses?: number;

  @ApiPropertyOptional({ description: '激活码过期时间（ISO 字符串，不填表示不过期）', nullable: true })
  @IsOptional()
  @IsString()
  expiresAt?: string | null;

  @ApiPropertyOptional({ description: '激活码前缀（2~6 位字母数字，默认 ON）', example: 'ON' })
  @IsOptional()
  @IsString()
  prefix?: string;

  @ApiPropertyOptional({ description: '备注（如：小红书活动 / 专属客户开通）' })
  @IsOptional()
  @IsString()
  note?: string;
}

const SELF_CLAIM_TRIAL_PLAN_CODE = 'advanced';
const SELF_CLAIM_TRIAL_DAYS = 30;
const TRIAL_CHANGE_REASONS = ['new_user_trial_campaign', 'self_claim_trial_30d'];
const REDEEM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

type MeteredResource = 'marketingExports' | 'monthlySms';

@Injectable()
export class SubscriptionsService implements OnModuleInit {
  private readonly logger = new Logger(SubscriptionsService.name);

  constructor(private prisma: PrismaService) {}

  async onModuleInit() {
    try {
      await this.ensureDefaultPlans();
      const backfilled = await this.backfillMissingFreeSubscriptions();
      if (backfilled > 0) {
        this.logger.log(`Initialized free subscription for ${backfilled} technician(s)`);
      }
    } catch (error) {
      this.logger.error('Failed to initialize subscription plans or backfill free subscriptions', error);
    }
  }

  async backfillMissingFreeSubscriptions(): Promise<number> {
    try {
      const freePlan = await this.ensureFreePlan();
      const techniciansWithoutSub = await this.prisma.technician.findMany({
        where: {
          status: { not: 'deleted' },
          subscription: null,
        },
        select: { id: true, createdAt: true },
      });

      if (!techniciansWithoutSub?.length) {
        return 0;
      }

      let count = 0;
      for (const tech of techniciansWithoutSub) {
        await this.prisma.technicianSubscription.upsert({
          where: { technicianId: tech.id },
          create: {
            technicianId: tech.id,
            planId: freePlan.id,
            status: 'active',
            startedAt: tech.createdAt ?? new Date(),
            expiredAt: null,
          },
          update: {},
        });
        count++;
      }
      return count;
    } catch {
      return 0;
    }
  }

  getPlanTemplates() {
    return PLAN_TEMPLATES;
  }

  async findPlans(activeOnly = false, technicianId?: number) {
    await this.ensureDefaultPlans();
    const now = new Date();
    const plans = await this.prisma.subscriptionPlan.findMany({
      where: activeOnly ? { status: 'active' } : undefined,
      orderBy: [{ sortOrder: 'asc' }, { price: 'asc' }],
    });

    let currentSub: any = null;
    if (technicianId && this.prisma.technicianSubscription?.findUnique) {
      currentSub = await this.prisma.technicianSubscription.findUnique({
        where: { technicianId },
        include: { plan: true },
      });
    }

    const filtered = activeOnly
      ? plans.filter((plan: any) => isPlanCurrentlyEffective(plan, now))
      : plans;

    return filtered.map((plan: any) => this.mapPlan(plan, now, currentSub));
  }

  async getCurrentForTechnician(technicianId: number) {
    const freePlan = await this.ensureFreePlan();
    let subscription = await this.prisma.technicianSubscription.findUnique({
      where: { technicianId },
      include: { plan: true },
    });
    const now = new Date();
    if (
      subscription?.pendingPlanCode &&
      subscription.changeEffectiveAt &&
      subscription.changeEffectiveAt <= now
    ) {
      subscription = await this.applyScheduledPlanChange(subscription, now);
    }
    const expired = Boolean(
      subscription?.expiredAt && subscription.expiredAt < now,
    );
    if (!subscription || expired || subscription.status !== 'active') {
      const previousPlanCode = subscription?.plan?.code ?? null;
      subscription = await this.prisma.technicianSubscription.upsert({
        where: { technicianId },
        create: {
          technicianId,
          planId: freePlan.id,
          status: 'active',
          startedAt: now,
          expiredAt: null,
        },
        update: {
          planId: freePlan.id,
          status: 'active',
          startedAt: now,
          expiredAt: null,
          cancelledAt: expired ? now : subscription?.cancelledAt,
        },
        include: { plan: true },
      });
      await this.prisma.subscriptionChange.create({
        data: {
          technicianId,
          fromPlanCode: previousPlanCode,
          toPlanCode: freePlan.code,
          reason: expired ? 'expired' : 'fallback_to_free',
          effectiveAt: now,
        },
      });
    }
    const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const activeSince = this.activeSince(now);
    const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const [
      customerCount,
      monthlyBookings,
      worksCount,
      resourceUsage,
      storageUsage,
    ] = await Promise.all([
      this.prisma.customer.count({
        where: {
          technicianId,
          archivedAt: null,
          OR: this.activeCustomerConditions(activeSince),
        },
      }),
      this.prisma.order.count({
        where: {
          technicianId,
          createdAt: {
            gte: periodStart,
          },
          status: {
            in: ['pending_quote', 'pending_confirm', 'confirmed', 'completed'],
          },
        },
      }),
      this.prisma.nailWork.count({
        where: { techId: technicianId, publicationStatus: { not: 'draft' } },
      }),
      this.prisma.subscriptionResourceUsage.findUnique({
        where: { technicianId_period: { technicianId, period } },
      }),
      this.prisma.subscriptionResourceUsage.findUnique({
        where: {
          technicianId_period: { technicianId, period: 'lifetime' },
        },
      }),
    ]);
    const features = this.parseFeatures(subscription.plan.features);
    return {
      id: subscription.id,
      status: subscription.status,
      startedAt: subscription.startedAt,
      expiredAt: subscription.expiredAt,
      pendingChange:
        subscription.pendingPlanCode && subscription.changeEffectiveAt
          ? {
              planCode: subscription.pendingPlanCode,
              effectiveAt: subscription.changeEffectiveAt,
            }
          : null,
      plan: {
        id: subscription.plan.id,
        code: subscription.plan.code,
        name: subscription.plan.name,
        price: subscription.plan.price,
        billingCycle: subscription.plan.billingCycle,
        features,
        maxCustomers: subscription.plan.maxCustomers,
        maxMonthlyBookings: subscription.plan.maxMonthlyBookings,
        maxWorks: subscription.plan.maxWorks,
        maxStorageBytes: subscription.plan.maxStorageBytes,
        maxMarketingExports: subscription.plan.maxMarketingExports,
        maxMonthlySms: subscription.plan.maxMonthlySms,
        maxEmployees: subscription.plan.maxEmployees,
        maxBookingPages: subscription.plan.maxBookingPages,
        targetStage: subscription.plan.targetStage,
        description: subscription.plan.description,
      },
      usage: {
        customerCount,
        monthlyBookings,
        worksCount,
        storageBytes: storageUsage?.storageBytes ?? 0,
        marketingExports: resourceUsage?.marketingExports ?? 0,
        monthlySms: resourceUsage?.smsSent ?? 0,
      },
      entitlements: {
        customers: this.toEntitlement(
          customerCount,
          subscription.plan.maxCustomers,
        ),
        monthlyBookings: this.toEntitlement(
          monthlyBookings,
          subscription.plan.maxMonthlyBookings,
        ),
        works: this.toEntitlement(worksCount, subscription.plan.maxWorks),
        storage: this.toEntitlement(
          storageUsage?.storageBytes ?? 0,
          subscription.plan.maxStorageBytes,
        ),
        marketingExports: this.toEntitlement(
          resourceUsage?.marketingExports ?? 0,
          subscription.plan.maxMarketingExports,
        ),
        monthlySms: this.toEntitlement(
          resourceUsage?.smsSent ?? 0,
          subscription.plan.maxMonthlySms,
        ),
      },
      limits: {
        customersReached:
          subscription.plan.maxCustomers != null &&
          customerCount >= subscription.plan.maxCustomers,
        monthlyBookingsReached:
          subscription.plan.maxMonthlyBookings != null &&
          monthlyBookings >= subscription.plan.maxMonthlyBookings,
      },
      trialEligibility: await this.getTrialEligibility(
        technicianId,
        subscription.plan.code,
      ),
      paymentReady: true,
      upgradeMode: 'wechat_pay',
    };
  }

  private async getTrialEligibility(
    technicianId: number,
    currentPlanCode: string,
  ) {
    const priorTrial = this.prisma.subscriptionChange?.findFirst
      ? await this.prisma.subscriptionChange.findFirst({
          where: {
            technicianId,
            reason: { in: TRIAL_CHANGE_REASONS },
          },
          select: { id: true },
        })
      : null;
    const alreadyClaimed = Boolean(priorTrial);
    const isFree = currentPlanCode === 'free';
    return {
      eligible: isFree && !alreadyClaimed,
      planCode: SELF_CLAIM_TRIAL_PLAN_CODE,
      planName: '高阶版',
      days: SELF_CLAIM_TRIAL_DAYS,
      alreadyClaimed,
    };
  }

  async claimTrial(technicianId: number) {
    await this.ensureDefaultPlans();
    const current = await this.getCurrentForTechnician(technicianId);
    if (current.plan.code !== 'free') {
      throw new BadRequestException('当前已是付费版本，无需领取 30 天体验卡');
    }
    if (current.trialEligibility?.alreadyClaimed) {
      throw new ConflictException('您已领取过 30 天高阶版体验卡');
    }
    const targetPlan = await this.prisma.subscriptionPlan.findUnique({
      where: { code: SELF_CLAIM_TRIAL_PLAN_CODE },
    });
    if (!targetPlan || targetPlan.status !== 'active') {
      throw new NotFoundException('高阶版体验套餐暂不可用');
    }
    const now = new Date();
    const expiredAt = new Date(
      now.getTime() + SELF_CLAIM_TRIAL_DAYS * 24 * 60 * 60 * 1000,
    );
    await this.prisma.$transaction(async (tx) => {
      const duplicated = await tx.subscriptionChange.findFirst({
        where: {
          technicianId,
          reason: { in: TRIAL_CHANGE_REASONS },
        },
        select: { id: true },
      });
      if (duplicated) {
        throw new ConflictException('您已领取过 30 天高阶版体验卡');
      }
      await tx.technicianSubscription.upsert({
        where: { technicianId },
        create: {
          technicianId,
          planId: targetPlan.id,
          status: 'active',
          startedAt: now,
          expiredAt,
          lastPaidAmountCents: 0,
        },
        update: {
          planId: targetPlan.id,
          status: 'active',
          startedAt: now,
          expiredAt,
          pendingPlanCode: null,
          changeEffectiveAt: null,
          lastPaidAmountCents: 0,
        },
      });
      await tx.subscriptionChange.create({
        data: {
          technicianId,
          fromPlanCode: current.plan.code,
          toPlanCode: targetPlan.code,
          reason: 'self_claim_trial_30d',
          effectiveAt: now,
          metadata: JSON.stringify({
            trialDays: SELF_CLAIM_TRIAL_DAYS,
            expiredAt: expiredAt.toISOString(),
          }),
        },
      });
    });
    const subscription = await this.getCurrentForTechnician(technicianId);
    return {
      claimed: {
        planCode: targetPlan.code,
        planName: targetPlan.name,
        days: SELF_CLAIM_TRIAL_DAYS,
        expiredAt,
      },
      subscription,
    };
  }

  async redeemCode(technicianId: number, rawCode: string) {
    const normalizedCode = String(rawCode || '')
      .trim()
      .toUpperCase();
    if (!normalizedCode) {
      throw new BadRequestException('请输入权益激活码');
    }
    await this.ensureDefaultPlans();
    const now = new Date();
    const redeemed = await this.prisma.$transaction(async (tx) => {
      const codeRecord = await tx.subscriptionRedeemCode.findUnique({
        where: { code: normalizedCode },
      });
      if (!codeRecord) {
        throw new NotFoundException('激活码无效，请核对后重试');
      }
      if (codeRecord.status !== 'active') {
        throw new BadRequestException('该激活码已停用');
      }
      if (codeRecord.expiresAt && codeRecord.expiresAt < now) {
        throw new BadRequestException('该激活码已过期');
      }
      if (codeRecord.usedCount >= codeRecord.maxUses) {
        throw new BadRequestException('该激活码已被使用完');
      }
      const alreadyUsed = await tx.subscriptionRedeemRecord.findUnique({
        where: {
          codeId_technicianId: {
            codeId: codeRecord.id,
            technicianId,
          },
        },
      });
      if (alreadyUsed) {
        throw new ConflictException('您已兑换过该激活码');
      }
      const targetPlan = await tx.subscriptionPlan.findUnique({
        where: { code: codeRecord.planCode },
      });
      if (!targetPlan || targetPlan.status !== 'active') {
        throw new NotFoundException('激活码对应的套餐暂不可用');
      }
      const updatedCode = await tx.subscriptionRedeemCode.updateMany({
        where: {
          id: codeRecord.id,
          status: 'active',
          usedCount: { lt: codeRecord.maxUses },
        },
        data: {
          usedCount: { increment: 1 },
        },
      });
      if (updatedCode.count !== 1) {
        throw new BadRequestException('该激活码已被使用完');
      }
      const existing = await tx.technicianSubscription.findUnique({
        where: { technicianId },
        include: { plan: true },
      });
      const isSameActivePlan = Boolean(
        existing &&
          existing.status === 'active' &&
          existing.plan?.code === targetPlan.code &&
          existing.expiredAt &&
          existing.expiredAt > now,
      );
      const baseTime = isSameActivePlan
        ? existing!.expiredAt!.getTime()
        : now.getTime();
      const newExpiredAt = new Date(
        baseTime + codeRecord.durationDays * 24 * 60 * 60 * 1000,
      );
      await tx.technicianSubscription.upsert({
        where: { technicianId },
        create: {
          technicianId,
          planId: targetPlan.id,
          status: 'active',
          startedAt: now,
          expiredAt: newExpiredAt,
          lastPaidAmountCents: 0,
        },
        update: {
          planId: targetPlan.id,
          status: 'active',
          startedAt: isSameActivePlan ? existing!.startedAt : now,
          expiredAt: newExpiredAt,
          pendingPlanCode: null,
          changeEffectiveAt: null,
        },
      });
      await tx.subscriptionRedeemRecord.create({
        data: {
          codeId: codeRecord.id,
          technicianId,
          planCode: targetPlan.code,
          durationDays: codeRecord.durationDays,
          redeemedAt: now,
        },
      });
      await tx.subscriptionChange.create({
        data: {
          technicianId,
          fromPlanCode: existing?.plan?.code ?? null,
          toPlanCode: targetPlan.code,
          reason: 'redeem_code',
          effectiveAt: now,
          metadata: JSON.stringify({
            code: codeRecord.code,
            durationDays: codeRecord.durationDays,
            extended: isSameActivePlan,
            expiredAt: newExpiredAt.toISOString(),
          }),
        },
      });
      return {
        code: codeRecord.code,
        planCode: targetPlan.code,
        planName: targetPlan.name,
        durationDays: codeRecord.durationDays,
        extended: isSameActivePlan,
        expiredAt: newExpiredAt,
      };
    });
    const subscription = await this.getCurrentForTechnician(technicianId);
    return { redeemed, subscription };
  }

  async listRedeemCodes(params?: { status?: string; planCode?: string }) {
    const where: any = {};
    if (params?.status) where.status = params.status;
    if (params?.planCode) where.planCode = params.planCode;
    return this.prisma.subscriptionRedeemCode.findMany({
      where,
      include: {
        records: {
          orderBy: { redeemedAt: 'desc' },
          take: 5,
          include: {
            technician: { select: { id: true, name: true, phone: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async createRedeemCodes(dto: CreateRedeemCodesDto, adminUserId?: number) {
    await this.ensureDefaultPlans();
    const targetPlan = await this.prisma.subscriptionPlan.findUnique({
      where: { code: dto.planCode },
    });
    if (!targetPlan || targetPlan.code === 'free') {
      throw new BadRequestException('目标套餐无效（仅支持付费套餐）');
    }
    const count = Math.min(50, Math.max(1, dto.count ?? 1));
    const maxUses = Math.min(1000, Math.max(1, dto.maxUses ?? 1));
    const expiresAt = this.parseOptionalDate(dto.expiresAt);
    const prefix =
      String(dto.prefix || 'ON')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 6) || 'ON';
    const note = dto.note?.trim() || null;

    const created: any[] = [];
    for (let i = 0; i < count; i += 1) {
      let code = '';
      for (let attempt = 0; attempt < 10; attempt += 1) {
        const candidate = this.generateRedeemCode(prefix);
        const dup = await this.prisma.subscriptionRedeemCode.findUnique({
          where: { code: candidate },
          select: { id: true },
        });
        if (!dup) {
          code = candidate;
          break;
        }
      }
      if (!code) {
        throw new ConflictException('生成激活码冲突，请重试');
      }
      const row = await this.prisma.subscriptionRedeemCode.create({
        data: {
          code,
          planCode: targetPlan.code,
          durationDays: dto.durationDays,
          maxUses,
          expiresAt,
          note,
          createdByAdminId: adminUserId ?? null,
        },
      });
      created.push(row);
    }
    return { count: created.length, codes: created };
  }

  async disableRedeemCode(id: number) {
    const existing = await this.prisma.subscriptionRedeemCode.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('激活码不存在');
    }
    return this.prisma.subscriptionRedeemCode.update({
      where: { id },
      data: { status: 'disabled' },
    });
  }

  private generateRedeemCode(prefix: string): string {
    const bytes = randomBytes(8);
    const chars: string[] = [];
    for (let i = 0; i < 8; i += 1) {
      chars.push(REDEEM_CODE_ALPHABET[bytes[i] % REDEEM_CODE_ALPHABET.length]);
    }
    return `${prefix}-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}`;
  }

  async assertFeature(technicianId: number, feature: string) {
    const current = await this.getCurrentForTechnician(technicianId);
    if (!current.plan.features.includes(feature)) {
      await this.recordUpgradeTrigger(
        technicianId,
        `feature_${feature}`,
        current.plan?.code,
      );
      throw new ForbiddenException('当前套餐不包含此功能');
    }
    return current;
  }

  async assertAnyFeature(technicianId: number, features: string[]) {
    const current = await this.getCurrentForTechnician(technicianId);
    if (!features.some((feature) => current.plan.features.includes(feature))) {
      await this.recordUpgradeTrigger(
        technicianId,
        `feature_${features.join('_or_')}`,
        current.plan?.code,
      );
      throw new ForbiddenException('当前套餐不包含此功能');
    }
    return current;
  }

  async assertCanCreateBooking(technicianId: number) {
    const current = await this.getCurrentForTechnician(technicianId);
    if (current.limits.monthlyBookingsReached) {
      await this.recordUpgradeTrigger(
        technicianId,
        'booking_quota_reached',
        current.plan?.code,
      );
      throw new ForbiddenException({
        code: 'QUOTA_EXCEEDED',
        resource: 'monthlyBookings',
        message: '当前套餐本月预约额度已用完，请升级套餐',
        limit: current.plan?.maxMonthlyBookings ?? null,
        used: current.usage?.monthlyBookings ?? 0,
        planName: current.plan?.name ?? '免费版',
        planCode: current.plan?.code ?? 'free',
      });
    }
    return current;
  }

  async assertCanCreateWork(technicianId: number) {
    const current = await this.getCurrentForTechnician(technicianId);
    if (current.entitlements.works.reached) {
      await this.recordUpgradeTrigger(
        technicianId,
        'works_quota_reached',
        current.plan?.code,
      );
      throw new ForbiddenException({
        code: 'QUOTA_EXCEEDED',
        resource: 'works',
        message: '当前套餐作品额度已用完，请升级套餐',
        limit: current.plan?.maxWorks ?? null,
        used: current.usage?.worksCount ?? 0,
        planName: current.plan?.name ?? '免费版',
        planCode: current.plan?.code ?? 'free',
      });
    }
    return current;
  }

  async assertCanActivateCustomer(technicianId: number, clientUserId: number) {
    const activeCustomer = await this.prisma.customer.findFirst({
      where: {
        technicianId,
        clientUserId,
        archivedAt: null,
        OR: this.activeCustomerConditions(this.activeSince(new Date())),
      },
      select: { id: true },
    });
    if (activeCustomer) return;

    const current = await this.getCurrentForTechnician(technicianId);
    if (current.entitlements.customers.reached) {
      await this.recordUpgradeTrigger(
        technicianId,
        'customer_quota_reached',
        current.plan?.code,
      );
      throw new ForbiddenException({
        code: 'QUOTA_EXCEEDED',
        resource: 'customers',
        message: '当前套餐活跃客户额度已用完，请升级套餐',
        limit: current.plan?.maxCustomers ?? null,
        used: current.usage?.customerCount ?? 0,
        planName: current.plan?.name ?? '免费版',
        planCode: current.plan?.code ?? 'free',
      });
    }
  }

  async assertCanUseStorage(technicianId: number, bytes: number) {
    const current = await this.getCurrentForTechnician(technicianId);
    const storage = current.entitlements.storage;
    if (storage.limit != null && storage.used + bytes > storage.limit) {
      await this.recordUpgradeTrigger(
        technicianId,
        'storage_quota_reached',
        current.plan?.code,
        { requestedBytes: bytes },
      );
      throw new ForbiddenException({
        code: 'QUOTA_EXCEEDED',
        resource: 'storage',
        message: '当前套餐存储空间不足，请清理素材或升级套餐',
        limit: storage?.limit ?? null,
        used: storage?.used ?? 0,
        planName: current.plan?.name ?? '免费版',
        planCode: current.plan?.code ?? 'free',
      });
    }
  }

  async recordStorageUsage(technicianId: number, bytes: number) {
    if (bytes <= 0) return;
    const period = 'lifetime';
    await this.prisma.subscriptionResourceUsage.upsert({
      where: { technicianId_period: { technicianId, period } },
      create: { technicianId, period, storageBytes: bytes },
      update: { storageBytes: { increment: bytes } },
    });
  }

  async releaseStorageUsage(technicianId: number, bytes: number) {
    if (bytes <= 0) return;
    const period = 'lifetime';
    const usage = await this.prisma.subscriptionResourceUsage.findUnique({
      where: { technicianId_period: { technicianId, period } },
    });
    if (!usage) return;
    await this.prisma.subscriptionResourceUsage.update({
      where: { technicianId_period: { technicianId, period } },
      data: { storageBytes: Math.max(0, usage.storageBytes - bytes) },
    });
  }

  async consumeMonthlyResource(
    technicianId: number,
    resource: MeteredResource,
    idempotencyKey: string,
    amount = 1,
    metadata?: Record<string, unknown>,
  ) {
    const normalizedKey = idempotencyKey?.trim();
    if (!normalizedKey) throw new ConflictException('缺少资源消费幂等键');
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new ConflictException('资源消费数量无效');
    }
    const resourceType =
      resource === 'marketingExports' ? 'marketing_export' : 'sms';
    const existing = await this.prisma.subscriptionUsageEvent.findUnique({
      where: {
        technicianId_resourceType_idempotencyKey: {
          technicianId,
          resourceType,
          idempotencyKey: normalizedKey,
        },
      },
    });
    if (existing) return this.getCurrentForTechnician(technicianId);

    const current = await this.getCurrentForTechnician(technicianId);
    const entitlement = current.entitlements[resource];
    if (
      entitlement.limit != null &&
      entitlement.used + amount > entitlement.limit
    ) {
      const label = resource === 'marketingExports' ? '宣传导出' : '短信';
      await this.recordUpgradeTrigger(
        technicianId,
        `${resourceType}_quota_reached`,
        current.plan?.code,
        { amount },
      );
      throw new ForbiddenException({
        code: 'QUOTA_EXCEEDED',
        resource,
        message: `当前套餐${label}额度已用完，请购买资源包或升级套餐`,
        limit: entitlement?.limit ?? null,
        used: entitlement?.used ?? 0,
        planName: current.plan?.name ?? '免费版',
        planCode: current.plan?.code ?? 'free',
      });
    }
    const now = new Date();
    const period = this.monthPeriod(now);
    await this.prisma.$transaction(async (tx) => {
      await tx.subscriptionUsageEvent.create({
        data: {
          technicianId,
          resourceType,
          idempotencyKey: normalizedKey,
          amount,
          period,
          metadata: metadata ? JSON.stringify(metadata) : null,
        },
      });
      const latestUsage = await tx.subscriptionResourceUsage.findUnique({
        where: { technicianId_period: { technicianId, period } },
      });
      const latestUsed =
        resource === 'marketingExports'
          ? (latestUsage?.marketingExports ?? 0)
          : (latestUsage?.smsSent ?? 0);
      if (
        entitlement.limit != null &&
        latestUsed + amount > entitlement.limit
      ) {
        const label = resource === 'marketingExports' ? '宣传导出' : '短信';
        throw new ForbiddenException({
          code: 'QUOTA_EXCEEDED',
          resource,
          message: `当前套餐${label}额度已用完，请购买资源包或升级套餐`,
          limit: entitlement?.limit ?? null,
          used: latestUsed,
          planName: current.plan?.name ?? '免费版',
          planCode: current.plan?.code ?? 'free',
        });
      }
      await tx.subscriptionResourceUsage.upsert({
        where: { technicianId_period: { technicianId, period } },
        create: {
          technicianId,
          period,
          ...(resource === 'marketingExports'
            ? { marketingExports: amount }
            : { smsSent: amount }),
        },
        update:
          resource === 'marketingExports'
            ? { marketingExports: { increment: amount } }
            : { smsSent: { increment: amount } },
      });
    });
    return this.getCurrentForTechnician(technicianId);
  }

  async getSubscriptionMetrics(startDate?: string, endDate?: string) {
    const createdAt = this.dateRange(startDate, endDate);
    const [triggers, changes] = await Promise.all([
      this.prisma.subscriptionMetricEvent.groupBy({
        by: ['eventType', 'source', 'planCode'],
        where: createdAt ? { createdAt } : undefined,
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
      }),
      this.prisma.subscriptionChange.groupBy({
        by: ['reason'],
        where: createdAt ? { createdAt } : undefined,
        _count: { id: true },
      }),
    ]);
    return {
      upgradeTriggers: triggers.map((item) => ({
        eventType: item.eventType,
        source: item.source,
        planCode: item.planCode,
        count: item._count.id,
      })),
      subscriptionChanges: changes.map((item) => ({
        reason: item.reason,
        count: item._count.id,
      })),
    };
  }

  private async recordUpgradeTrigger(
    technicianId: number,
    source: string,
    planCode?: string,
    metadata?: Record<string, unknown>,
  ) {
    await this.prisma.subscriptionMetricEvent.create({
      data: {
        technicianId,
        eventType: 'upgrade_trigger',
        source,
        planCode,
        metadata: metadata ? JSON.stringify(metadata) : null,
      },
    });
  }

  private dateRange(startDate?: string, endDate?: string) {
    if (!startDate && !endDate) return undefined;
    return {
      ...(startDate ? { gte: new Date(startDate) } : {}),
      ...(endDate
        ? {
            lte: /^\d{4}-\d{2}-\d{2}$/.test(endDate)
              ? new Date(`${endDate}T23:59:59.999`)
              : new Date(endDate),
          }
        : {}),
    };
  }

  async previewPlanChange(technicianId: number, planId: number) {
    const [current, target] = await Promise.all([
      this.getCurrentForTechnician(technicianId),
      this.findPlanById(planId),
    ]);
    const now = new Date();
    const direction =
      this.planLevel(target.code) >= this.planLevel(current.plan.code)
        ? 'upgrade'
        : 'downgrade';
    const effectiveAt =
      direction === 'downgrade' && current.expiredAt
        ? current.expiredAt
        : now;
    const proration = calculateUpgradeProration(
      {
        ...current,
        planId: current.plan?.id,
        plan: current.plan,
      },
      target,
      now,
    );
    const affected = Object.entries(current.entitlements)
      .filter(([key]) => key in this.planLimits(target))
      .map(([key, entitlement]) => {
        const nextLimit = this.planLimits(target)[key];
        return {
          resource: key,
          used: entitlement.used,
          currentLimit: entitlement.limit,
          nextLimit,
          willBeReadOnly: nextLimit != null && entitlement.used > nextLimit,
        };
      });
    return {
      direction,
      effectiveAt,
      currentPlan: current.plan,
      targetPlan: this.mapPlan(target, now),
      proration,
      affected,
      dataRetention: '历史客户、预约、作品和经营数据不会删除',
    };
  }

  async findSubscriptionChanges(technicianId: number) {
    return this.prisma.subscriptionChange.findMany({
      where: { technicianId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findPlanById(id: number) {
    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { id },
    });

    if (!plan) {
      throw new NotFoundException('Subscription plan not found');
    }

    return plan;
  }

  private parseOptionalDate(val?: string | Date | null): Date | null {
    if (val === null || val === undefined || val === '') return null;
    const d = val instanceof Date ? val : new Date(val);
    if (Number.isNaN(d.getTime())) {
      throw new BadRequestException('日期时间格式无效');
    }
    return d;
  }

  private validatePlanPayload(dto: Partial<CreateSubscriptionPlanDto>) {
    if (dto.billingCycle) {
      const validCycles = ['free', 'monthly', 'quarterly', 'yearly', 'permanent'];
      if (!validCycles.includes(dto.billingCycle)) {
        throw new BadRequestException('计费周期仅支持 free、monthly、quarterly、yearly、permanent');
      }
    }
    if (dto.discountPrice != null && dto.price != null && Number(dto.discountPrice) >= Number(dto.price)) {
      throw new BadRequestException('折扣价必须低于原价');
    }
  }

  async createPlan(dto: CreateSubscriptionPlanDto) {
    this.validatePlanPayload(dto);
    const existing = await this.prisma.subscriptionPlan.findUnique({
      where: { code: dto.code },
    });

    if (existing) {
      throw new ConflictException('Plan with this code already exists');
    }

    const created = await this.prisma.subscriptionPlan.create({
      data: {
        name: dto.name,
        code: dto.code,
        templateCode: dto.templateCode || null,
        price: dto.price,
        discountPrice: dto.discountPrice ?? null,
        billingCycle: dto.billingCycle,
        effectiveStartAt: this.parseOptionalDate(dto.effectiveStartAt),
        effectiveEndAt: this.parseOptionalDate(dto.effectiveEndAt),
        discountStartAt: this.parseOptionalDate(dto.discountStartAt),
        discountEndAt: this.parseOptionalDate(dto.discountEndAt),
        sortOrder: dto.sortOrder ?? 0,
        maxCustomers: dto.maxCustomers,
        maxMonthlyBookings: dto.maxMonthlyBookings,
        maxWorks: dto.maxWorks,
        maxStorageBytes: dto.maxStorageBytes,
        maxMarketingExports: dto.maxMarketingExports,
        maxMonthlySms: dto.maxMonthlySms,
        maxEmployees: dto.maxEmployees,
        maxBookingPages: dto.maxBookingPages,
        targetStage: dto.targetStage,
        description: dto.description,
        features: dto.features ? JSON.stringify(dto.features) : undefined,
        status: dto.status || 'active',
      },
    });
    return this.mapPlan(created);
  }

  async updatePlan(id: number, dto: Partial<CreateSubscriptionPlanDto>) {
    const existing = await this.findPlanById(id);
    this.validatePlanPayload({
      price: dto.price ?? existing.price,
      discountPrice: dto.discountPrice !== undefined ? dto.discountPrice : existing.discountPrice,
      billingCycle: dto.billingCycle ?? existing.billingCycle,
    });

    const data: any = { ...dto };
    if (dto.features !== undefined) {
      data.features = Array.isArray(dto.features) ? JSON.stringify(dto.features) : dto.features;
    }
    if (dto.effectiveStartAt !== undefined) data.effectiveStartAt = this.parseOptionalDate(dto.effectiveStartAt);
    if (dto.effectiveEndAt !== undefined) data.effectiveEndAt = this.parseOptionalDate(dto.effectiveEndAt);
    if (dto.discountStartAt !== undefined) data.discountStartAt = this.parseOptionalDate(dto.discountStartAt);
    if (dto.discountEndAt !== undefined) data.discountEndAt = this.parseOptionalDate(dto.discountEndAt);

    const updated = await this.prisma.subscriptionPlan.update({
      where: { id },
      data,
    });
    return this.mapPlan(updated);
  }

  async findTechnicianSubscriptions(technicianId?: number, status?: string) {
    await this.backfillMissingFreeSubscriptions();

    const where: any = {};

    if (technicianId) {
      where.technicianId = technicianId;
    }

    if (status) {
      where.status = status;
    }

    where.technician = { status: { not: 'deleted' } };

    return this.prisma.technicianSubscription.findMany({
      where,
      include: {
        technician: { select: { id: true, name: true, phone: true } },
        plan: true,
      },
      orderBy: [{ technicianId: 'desc' }, { startedAt: 'desc' }],
    });
  }

  async findSubscriptionPayments(params: {
    page?: number;
    limit?: number;
    status?: string;
    technicianId?: number;
  }) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 20));

    const now = new Date();
    // 超过 15 分钟仍停留在 pending 的订阅单自动标记为超时关闭，避免长期挂在“支付中”
    const expireBefore = new Date(now.getTime() - 15 * 60 * 1000);
    await this.prisma.paymentOrder.updateMany({
      where: {
        paymentType: 'subscription',
        status: 'pending',
        createdAt: { lt: expireBefore },
      },
      data: {
        status: 'cancelled',
        failureReason: '支付超时未完成，已自动关闭',
      },
    });

    const where: any = { paymentType: 'subscription' };
    if (params.status) where.status = params.status;
    if (params.technicianId) where.technicianId = params.technicianId;

    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const sevenDaysLater = new Date(now);
    sevenDaysLater.setDate(sevenDaysLater.getDate() + 7);

    const [
      records,
      total,
      totalPaidAgg,
      last30DaysAgg,
      expiringIn7Days,
      allPlans,
    ] = await Promise.all([
      this.prisma.paymentOrder.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          technician: { select: { id: true, name: true, phone: true } },
          subscription: {
            include: {
              plan: {
                select: { id: true, name: true, code: true, price: true },
              },
            },
          },
        },
      }),
      this.prisma.paymentOrder.count({ where }),
      this.prisma.paymentOrder.aggregate({
        where: { paymentType: 'subscription', status: 'paid' },
        _sum: { amountCents: true },
        _count: { id: true },
      }),
      this.prisma.paymentOrder.aggregate({
        where: {
          paymentType: 'subscription',
          status: 'paid',
          paidAt: { gte: thirtyDaysAgo },
        },
        _sum: { amountCents: true },
        _count: { id: true },
      }),
      this.prisma.technicianSubscription.count({
        where: {
          status: 'active',
          expiredAt: { gte: now, lte: sevenDaysLater },
          plan: { price: { gt: 0 } },
        },
      }),
      this.prisma.subscriptionPlan.findMany({
        select: { id: true, name: true, code: true, price: true },
      }),
    ]);

    const planByCode = new Map(allPlans.map((p) => [p.code, p]));
    const planById = new Map(allPlans.map((p) => [p.id, p]));

    return {
      data: records.map((item) => {
        let payload: {
          targetPlanCode?: string;
          targetPlanId?: number;
          paidAmountCents?: number;
        } | null = null;
        try {
          payload = item.providerPayload
            ? JSON.parse(item.providerPayload)
            : null;
        } catch {}

        const resolvedPlan =
          (payload?.targetPlanCode
            ? planByCode.get(payload.targetPlanCode)
            : null) ||
          (payload?.targetPlanId ? planById.get(payload.targetPlanId) : null) ||
          item.subscription?.plan ||
          null;

        const payableAmount = Number((item.amountCents / 100).toFixed(2));
        const paidAmount =
          item.status === 'paid'
            ? Number(
                (
                  ((typeof payload?.paidAmountCents === 'number'
                    ? payload.paidAmountCents
                    : item.amountCents) || 0) / 100
                ).toFixed(2),
              )
            : null;

        return {
          id: item.id,
          paymentNo: item.paymentNo,
          providerTradeNo: item.providerTradeNo,
          amount: payableAmount,
          payableAmount,
          paidAmount,
          channel: item.channel,
          status: item.status,
          failureReason: item.failureReason || null,
          paidAt: item.paidAt,
          createdAt: item.createdAt,
          technicianId: item.technicianId,
          technician: item.technician,
          plan: resolvedPlan,
        };
      }),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
      summary: {
        totalRevenue: Number(
          ((totalPaidAgg._sum.amountCents || 0) / 100).toFixed(2),
        ),
        last30DaysRevenue: Number(
          ((last30DaysAgg._sum.amountCents || 0) / 100).toFixed(2),
        ),
        paidCount: totalPaidAgg._count.id || 0,
        paidLast30DaysCount: last30DaysAgg._count.id || 0,
        expiringIn7Days,
      },
    };
  }

  async updateTechnicianSubscription(
    technicianId: number,
    dto: UpdateTechnicianSubscriptionDto,
  ) {
    const technician = await this.prisma.technician.findUnique({
      where: { id: technicianId },
    });

    if (!technician) {
      throw new NotFoundException('Technician not found');
    }

    const plan = await this.findPlanById(dto.planId);

    const existing = await this.prisma.technicianSubscription.findUnique({
      where: { technicianId },
      include: { plan: true },
    });

    const now = new Date();
    let resolvedExpiredAt: Date | null;
    if (dto.expiredAt === null) {
      resolvedExpiredAt = null;
    } else if (typeof dto.expiredAt === 'string' && dto.expiredAt.trim()) {
      const parsed = new Date(dto.expiredAt.trim());
      if (Number.isNaN(parsed.getTime())) {
        throw new BadRequestException('到期时间格式无效');
      }
      resolvedExpiredAt = parsed;
    } else {
      resolvedExpiredAt =
        plan.billingCycle !== 'free'
          ? new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
          : null;
    }

    const hasExplicitOverride =
      dto.expiredAt !== undefined || dto.applyAtPeriodEnd === false;
    const shouldSchedule = Boolean(
      !hasExplicitOverride &&
      existing &&
      existing.expiredAt &&
      existing.expiredAt > now &&
      this.planLevel(plan.code) < this.planLevel(existing.plan.code),
    );
    if (shouldSchedule) {
      const effectiveAt = existing!.expiredAt!;
      const scheduled = await this.prisma.technicianSubscription.update({
        where: { technicianId },
        data: {
          pendingPlanCode: plan.code,
          changeEffectiveAt: effectiveAt,
        },
        include: { plan: true },
      });
      await this.prisma.subscriptionChange.create({
        data: {
          technicianId,
          fromPlanCode: existing!.plan.code,
          toPlanCode: plan.code,
          reason: 'downgrade_scheduled',
          effectiveAt,
          metadata: dto.note?.trim()
            ? JSON.stringify({ note: dto.note.trim() })
            : null,
        },
      });
      return scheduled;
    }

    const updated = await this.prisma.technicianSubscription.upsert({
      where: { technicianId },
      update: {
        planId: dto.planId,
        status: 'active',
        startedAt: now,
        expiredAt: resolvedExpiredAt,
        pendingPlanCode: null,
        changeEffectiveAt: null,
      },
      create: {
        technicianId,
        planId: dto.planId,
        status: 'active',
        startedAt: now,
        expiredAt: resolvedExpiredAt,
      },
      include: { plan: true },
    });
    await this.prisma.subscriptionChange.create({
      data: {
        technicianId,
        fromPlanCode: existing?.plan?.code ?? null,
        toPlanCode: plan.code,
        reason:
          existing &&
          this.planLevel(plan.code) > this.planLevel(existing.plan.code)
            ? 'upgrade'
            : 'admin_change',
        effectiveAt: now,
        metadata: JSON.stringify({
          expiredAt: resolvedExpiredAt ? resolvedExpiredAt.toISOString() : null,
          ...(dto.note?.trim() ? { note: dto.note.trim() } : {}),
        }),
      },
    });
    return updated;
  }

  private async ensureFreePlan() {
    await this.ensureDefaultPlans();
    return this.prisma.subscriptionPlan.findUniqueOrThrow({
      where: { code: 'free' },
    });
  }

  private async ensureDefaultPlans() {
    const plans = [
      {
        code: 'free',
        name: '免费版',
        price: 0,
        billingCycle: 'free',
        maxCustomers: 15,
        maxMonthlyBookings: 15,
        maxWorks: 20,
        maxStorageBytes: 500 * 1024 * 1024,
        maxMarketingExports: 10,
        maxMonthlySms: 10,
        maxEmployees: 1,
        maxBookingPages: 1,
        targetStage: '新手体验、个人起步',
        description: '零门槛建立专属高定档案与预约避坑闭环',
        features: ['customer_management', 'booking', 'works', 'basic_insights'],
      },
      {
        code: 'starter',
        name: '入门版',
        price: 19,
        billingCycle: 'monthly',
        maxCustomers: 45,
        maxMonthlyBookings: 45,
        maxWorks: 60,
        maxStorageBytes: 2 * 1024 * 1024 * 1024,
        maxMarketingExports: 30,
        maxMonthlySms: 30,
        maxEmployees: 1,
        maxBookingPages: 1,
        targetStage: '成熟全职独立手艺人',
        description: '全职独立手艺人专属，维系高净值私客圈',
        features: [
          'customer_management',
          'booking',
          'works',
          'branding',
          'monthly_insights',
          'basic_export',
          'repurchase_reminder',
        ],
      },
      {
        code: 'advanced',
        name: '高阶版',
        price: 39,
        billingCycle: 'monthly',
        maxCustomers: 120,
        maxMonthlyBookings: 100,
        maxWorks: 150,
        maxStorageBytes: 5 * 1024 * 1024 * 1024,
        maxMarketingExports: 80,
        maxMonthlySms: 80,
        maxEmployees: 1,
        maxBookingPages: 1,
        targetStage: '知名美学主理人、客流外溢工坊',
        description: '高定独立工坊首选，提升多客流管理效率',
        features: [
          'customer_management',
          'booking',
          'works',
          'branding',
          'insights',
          'full_export',
          'smart_repurchase',
          'customer_segmentation',
        ],
      },
      {
        code: 'ultimate',
        name: '终极版',
        price: 69,
        billingCycle: 'monthly',
        maxCustomers: 300,
        maxMonthlyBookings: null,
        maxWorks: null,
        maxStorageBytes: 20 * 1024 * 1024 * 1024,
        maxMarketingExports: null,
        maxMonthlySms: 200,
        maxEmployees: 1,
        maxBookingPages: null,
        targetStage: '独立品牌工作室',
        description: '支持个人美学品牌矩阵经营',
        features: [
          'customer_management',
          'booking',
          'works',
          'team_branding',
          'team_insights',
          'full_export',
          'automation',
          'team_management',
        ],
      },
    ];
    await Promise.all(
      plans.map((plan) =>
        this.prisma.subscriptionPlan.upsert({
          where: { code: plan.code },
          create: {
            ...plan,
            features: JSON.stringify(plan.features),
            status: 'active',
          },
          update: {
            name: plan.name,
            price: plan.price,
            maxCustomers: plan.maxCustomers,
            maxMonthlyBookings: plan.maxMonthlyBookings,
            maxWorks: plan.maxWorks,
            maxStorageBytes: plan.maxStorageBytes,
            maxMarketingExports: plan.maxMarketingExports,
            maxMonthlySms: plan.maxMonthlySms,
            targetStage: plan.targetStage,
            description: plan.description,
            features: JSON.stringify(plan.features),
          },
        }),
      ),
    );
  }

  private toEntitlement(used: number, limit?: number | null) {
    const reached = limit != null && used >= limit;
    const percent =
      limit == null
        ? null
        : limit === 0
          ? used > 0
            ? 100
            : 0
          : Math.min(100, Math.round((used / limit) * 100));
    return {
      used,
      limit: limit ?? null,
      remaining: limit == null ? null : Math.max(0, limit - used),
      percent,
      reached,
      reminderLevel:
        percent == null
          ? 'normal'
          : percent >= 100
            ? 'limit'
            : percent >= 90
              ? 'warning'
              : percent >= 70
                ? 'notice'
                : 'normal',
    };
  }

  private async applyScheduledPlanChange(subscription: any, now: Date) {
    const target = await this.prisma.subscriptionPlan.findUnique({
      where: { code: subscription.pendingPlanCode },
    });
    if (!target || target.status !== 'active') {
      return this.prisma.technicianSubscription.update({
        where: { id: subscription.id },
        data: { pendingPlanCode: null, changeEffectiveAt: null },
        include: { plan: true },
      });
    }
    const updated = await this.prisma.technicianSubscription.update({
      where: { id: subscription.id },
      data: {
        planId: target.id,
        startedAt: now,
        expiredAt:
          target.billingCycle === 'free'
            ? null
            : new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
        pendingPlanCode: null,
        changeEffectiveAt: null,
      },
      include: { plan: true },
    });
    await this.prisma.subscriptionChange.create({
      data: {
        technicianId: subscription.technicianId,
        fromPlanCode: subscription.plan.code,
        toPlanCode: target.code,
        reason: 'downgrade_applied',
        effectiveAt: now,
      },
    });
    return updated;
  }

  private monthPeriod(now: Date) {
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  private planLevel(code: string) {
    return ['free', 'starter', 'advanced', 'ultimate'].indexOf(code);
  }

  private planLimits(plan: any): Record<string, number | null> {
    return {
      customers: plan.maxCustomers,
      monthlyBookings: plan.maxMonthlyBookings,
      works: plan.maxWorks,
      storage: plan.maxStorageBytes,
      marketingExports: plan.maxMarketingExports,
      monthlySms: plan.maxMonthlySms,
      employees: plan.maxEmployees,
      bookingPages: plan.maxBookingPages,
    };
  }

  private mapPlan(plan: any, now = new Date(), currentSub?: any) {
    const pricing = resolvePlanPricing(plan, now);
    const effective = isPlanCurrentlyEffective(plan, now);
    const upgradePreview =
      currentSub !== undefined
        ? calculateUpgradeProration(currentSub, plan, now)
        : undefined;
    return {
      ...plan,
      features: this.parseFeatures(plan.features),
      originalPrice: pricing.originalPrice,
      discountPrice: pricing.discountPrice,
      discountActive: pricing.discountActive,
      effectivePrice: pricing.effectivePrice,
      isCurrentlyEffective: effective,
      ...(upgradePreview ? { upgradePreview } : {}),
    };
  }

  private activeSince(now: Date) {
    const date = new Date(now);
    date.setFullYear(date.getFullYear() - 1);
    return date;
  }

  private activeCustomerConditions(activeSince: Date) {
    return [
      { orders: { some: { createdAt: { gte: activeSince } } } },
      { revenues: { some: { createdAt: { gte: activeSince } } } },
      { followUps: { some: { createdAt: { gte: activeSince } } } },
      { workAccesses: { some: { createdAt: { gte: activeSince } } } },
    ];
  }

  private parseFeatures(value?: string | null): string[] {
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
}
