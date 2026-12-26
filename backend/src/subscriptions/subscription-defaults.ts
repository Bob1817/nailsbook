import { fulfillPendingGiftVipForTechnician } from './pending-gift-vip';

export const DEFAULT_FREE_PLAN_CODE = 'free';

export const DEFAULT_FREE_PLAN_DATA = {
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
  features: JSON.stringify([
    'customer_management',
    'booking',
    'works',
    'basic_insights',
  ]),
  status: 'active',
};

const DEFAULT_TRIAL_PLAN_CODE = 'advanced';
const DEFAULT_TRIAL_DAYS = 30;
const DEFAULT_TRIAL_CAMPAIGN_END_AT = '2026-12-31T23:59:59+08:00';

export function getNewTechnicianTrialConfig(now = new Date()) {
  const rawEnabled = String(
    process.env.NEW_TECHNICIAN_TRIAL_ENABLED ?? 'true',
  )
    .trim()
    .toLowerCase();
  const enabled = !['false', '0', 'off', 'no'].includes(rawEnabled);

  const planCode =
    String(
      process.env.NEW_TECHNICIAN_TRIAL_PLAN_CODE ?? DEFAULT_TRIAL_PLAN_CODE,
    )
      .trim()
      .toLowerCase() || DEFAULT_TRIAL_PLAN_CODE;

  const rawDays = Number(
    process.env.NEW_TECHNICIAN_TRIAL_DAYS ?? DEFAULT_TRIAL_DAYS,
  );
  const days =
    Number.isFinite(rawDays) && rawDays > 0
      ? Math.floor(rawDays)
      : DEFAULT_TRIAL_DAYS;

  const startRaw = String(
    process.env.NEW_TECHNICIAN_TRIAL_CAMPAIGN_START_AT ?? '',
  ).trim();
  const endRaw = String(
    process.env.NEW_TECHNICIAN_TRIAL_CAMPAIGN_END_AT ??
      DEFAULT_TRIAL_CAMPAIGN_END_AT,
  ).trim();

  let withinWindow = true;
  if (startRaw) {
    const startAt = new Date(startRaw);
    if (!Number.isNaN(startAt.getTime()) && now < startAt) {
      withinWindow = false;
    }
  }
  if (endRaw) {
    const endAt = new Date(endRaw);
    if (!Number.isNaN(endAt.getTime()) && now > endAt) {
      withinWindow = false;
    }
  }

  return {
    active: enabled && withinWindow && days > 0 && planCode !== DEFAULT_FREE_PLAN_CODE,
    enabled,
    withinWindow,
    planCode,
    days,
    campaignEndAt: endRaw || null,
  };
}

/**
 * 确保美甲师账号初始化时绑定生效中的默认订阅。
 * 在「新用户 30 天高阶版体验活动」生效期内，新注册美甲师自动获得 30 天高阶版体验，
 * 到期后由 getCurrentForTechnician 自动平滑回落至免费版；活动结束后或找不到活动套餐时回落免费版。
 * 支持传入 PrismaClient 或 TransactionClient，幂等执行。
 */
export async function ensureDefaultFreeSubscription(
  prismaOrTx: any,
  technicianId: number,
  startedAt?: Date,
  options?: { allowNewUserTrial?: boolean },
) {
  if (!prismaOrTx?.technicianSubscription) {
    return null;
  }

  const existing = await prismaOrTx.technicianSubscription.findUnique?.({
    where: { technicianId },
    include: { plan: true },
  });

  if (existing) {
    return existing;
  }

  const pendingGiftResult = await fulfillPendingGiftVipForTechnician(
    prismaOrTx,
    technicianId,
  );
  if (pendingGiftResult?.subscription) {
    return pendingGiftResult.subscription;
  }

  const start = startedAt ?? new Date();
  const allowTrial = options?.allowNewUserTrial !== false;
  const trialConfig = allowTrial
    ? getNewTechnicianTrialConfig(start)
    : { active: false, planCode: DEFAULT_FREE_PLAN_CODE, days: 0 };

  if (trialConfig.active && prismaOrTx.subscriptionPlan?.findUnique) {
    const trialPlan = await prismaOrTx.subscriptionPlan.findUnique({
      where: { code: trialConfig.planCode },
    });
    if (
      trialPlan &&
      trialPlan.code === trialConfig.planCode &&
      (!trialPlan.status || trialPlan.status === 'active')
    ) {
      const expiredAt = new Date(
        start.getTime() + trialConfig.days * 24 * 60 * 60 * 1000,
      );
      const created = await prismaOrTx.technicianSubscription.create?.({
        data: {
          technicianId,
          planId: trialPlan.id,
          status: 'active',
          startedAt: start,
          expiredAt,
          lastPaidAmountCents: 0,
        },
        include: { plan: true },
      });
      if (prismaOrTx.subscriptionChange?.create) {
        await prismaOrTx.subscriptionChange.create({
          data: {
            technicianId,
            fromPlanCode: null,
            toPlanCode: trialPlan.code,
            reason: 'new_user_trial_campaign',
            effectiveAt: start,
            metadata: JSON.stringify({
              trialDays: trialConfig.days,
              expiredAt: expiredAt.toISOString(),
            }),
          },
        });
      }
      return created;
    }
  }

  let freePlan = await prismaOrTx.subscriptionPlan?.findUnique?.({
    where: { code: DEFAULT_FREE_PLAN_CODE },
  });

  if (!freePlan && prismaOrTx.subscriptionPlan?.create) {
    freePlan = await prismaOrTx.subscriptionPlan.create({
      data: DEFAULT_FREE_PLAN_DATA,
    });
  }

  if (!freePlan && prismaOrTx.subscriptionPlan?.findFirst) {
    freePlan = await prismaOrTx.subscriptionPlan.findFirst();
  }

  if (!freePlan) {
    return null;
  }

  return prismaOrTx.technicianSubscription.create?.({
    data: {
      technicianId,
      planId: freePlan.id,
      status: 'active',
      startedAt: start,
      expiredAt: null,
    },
    include: { plan: true },
  });
}
