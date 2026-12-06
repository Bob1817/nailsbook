export const FEATURE_LABEL_MAP: Record<string, string> = {
  basic_profile: '个人主页展示',
  customer_management: '专属客户档案',
  booking: '线上预约管理',
  works: '原创作品管理',
  basic_insights: '基础经营概览',
  monthly_insights: '月度经营分析',
  insights: '深度经营分析',
  team_insights: '团队经营分析',
  branding: '高级主页展示',
  team_branding: '工作室品牌主页',
  basic_export: '宣传素材导出',
  full_export: '全量高清导出',
  repurchase_reminder: '客户复购提醒',
  smart_repurchase: '智能复购运营',
  customer_segmentation: '客户分层标签',
  automation: '自动化运营',
  team_management: '多手艺人协作',
  referral_5_percent: '客户邀请与5%美甲基金',
};

export function formatStorageBytesLabel(bytes?: number | null): string {
  if (bytes == null) return '不限';
  const safe = Number(bytes) || 0;
  if (safe >= 1024 * 1024 * 1024) {
    const gb = safe / (1024 * 1024 * 1024);
    return `${Number.isInteger(gb) ? gb : gb.toFixed(1)}GB`;
  }
  if (safe >= 1024 * 1024) {
    const mb = safe / (1024 * 1024);
    return `${Number.isInteger(mb) ? mb : mb.toFixed(1)}MB`;
  }
  if (safe >= 1024) return `${(safe / 1024).toFixed(1)}KB`;
  return `${safe}B`;
}

export function resolveFeatureLabels(features: string[]): string[] {
  if (!Array.isArray(features)) return [];
  const tags: string[] = [];
  for (const raw of features) {
    const code = String(raw || '').trim();
    if (!code || /sms|短信/i.test(code)) continue;
    const mapped = FEATURE_LABEL_MAP[code];
    if (mapped) {
      if (!tags.includes(mapped)) tags.push(mapped);
    } else if (/[\u4e00-\u9fa5]/.test(code) && !tags.includes(code)) {
      tags.push(code);
    }
  }
  return tags;
}

export function buildPlanDisplayMetrics(plan: {
  maxCustomers?: number | null;
  maxMonthlyBookings?: number | null;
  maxWorks?: number | null;
  maxStorageBytes?: number | null;
}): Array<{ key: string; label: string; value: string; text: string }> {
  const customersVal = plan.maxCustomers == null ? '不限' : `${plan.maxCustomers} 位`;
  const bookingsVal = plan.maxMonthlyBookings == null ? '不限' : `${plan.maxMonthlyBookings} 单`;
  const worksVal = plan.maxWorks == null ? '不限' : `${plan.maxWorks} 款`;
  const storageVal = formatStorageBytesLabel(plan.maxStorageBytes);
  return [
    {
      key: 'customers',
      label: '活跃客户',
      value: customersVal,
      text: plan.maxCustomers == null ? '活跃客户不限' : `${plan.maxCustomers} 位活跃客户`,
    },
    {
      key: 'monthlyBookings',
      label: '本月预约',
      value: bookingsVal,
      text: plan.maxMonthlyBookings == null ? '每月预约不限' : `${plan.maxMonthlyBookings} 单/月预约`,
    },
    {
      key: 'works',
      label: '作品上限',
      value: worksVal,
      text: plan.maxWorks == null ? '作品数量不限' : `${plan.maxWorks} 款作品上限`,
    },
    {
      key: 'storage',
      label: '存储空间',
      value: storageVal,
      text: plan.maxStorageBytes == null ? '存储空间不限' : `${storageVal} 存储空间`,
    },
  ];
}

export const PLAN_TEMPLATES = [
  {
    templateCode: 'free',
    name: '自由美甲师',
    description: '零门槛建立专属高定档案与预约避坑闭环',
    targetStage: '新手体验、个人起步',
    billingCycle: 'free',
    price: 0,
    maxCustomers: 15,
    maxMonthlyBookings: 15,
    maxWorks: 20,
    maxStorageBytes: 500 * 1024 * 1024,
    maxMarketingExports: 10,
    maxMonthlySms: 10,
    maxEmployees: 1,
    maxBookingPages: 1,
    features: ['customer_management', 'booking', 'works', 'basic_insights'],
  },
  {
    templateCode: 'starter',
    name: '资深美甲师',
    description: '全职独立手艺人专属，维系高净值私客圈',
    targetStage: '成熟全职独立手艺人',
    billingCycle: 'monthly',
    price: 19,
    maxCustomers: 45,
    maxMonthlyBookings: 45,
    maxWorks: 60,
    maxStorageBytes: 2 * 1024 * 1024 * 1024,
    maxMarketingExports: 30,
    maxMonthlySms: 30,
    maxEmployees: 1,
    maxBookingPages: 1,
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
    templateCode: 'advanced',
    name: '高级美甲师',
    description: '高定独立工坊首选，提升多客流管理效率',
    targetStage: '知名美学主理人、客流外溢工坊',
    billingCycle: 'monthly',
    price: 39,
    maxCustomers: 120,
    maxMonthlyBookings: 100,
    maxWorks: 150,
    maxStorageBytes: 5 * 1024 * 1024 * 1024,
    maxMarketingExports: 80,
    maxMonthlySms: 80,
    maxEmployees: 1,
    maxBookingPages: 1,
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
    templateCode: 'ultimate',
    name: '品牌工作室',
    description: '支持个人美学品牌矩阵经营',
    targetStage: '独立品牌工作室',
    billingCycle: 'monthly',
    price: 69,
    maxCustomers: 300,
    maxMonthlyBookings: null,
    maxWorks: null,
    maxStorageBytes: 20 * 1024 * 1024 * 1024,
    maxMarketingExports: null,
    maxMonthlySms: 200,
    maxEmployees: 1,
    maxBookingPages: null,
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

export const BILLING_CYCLE_DAYS: Record<string, number | null> = {
  free: null,
  monthly: 30,
  quarterly: 90,
  yearly: 365,
  permanent: null,
};

export const SUBSCRIPTION_DURATION_TIERS = [
  { months: 1, discountRate: 1, discountLabel: '' },
  { months: 3, discountRate: 0.95, discountLabel: '9.5折' },
  { months: 6, discountRate: 0.9, discountLabel: '9折' },
  { months: 12, discountRate: 0.85, discountLabel: '8.5折' },
] as const;

export const ALLOWED_DURATION_MONTHS = [1, 3, 6, 12] as const;
export type SubscriptionDurationMonths =
  (typeof ALLOWED_DURATION_MONTHS)[number];

export function isAllowedDurationMonths(
  value: unknown,
): value is SubscriptionDurationMonths {
  const num = Number(value);
  return (
    Number.isInteger(num) &&
    (ALLOWED_DURATION_MONTHS as readonly number[]).includes(num)
  );
}

export function normalizeDurationMonths(
  durationMonths?: number | null,
  billingCycle?: string,
): SubscriptionDurationMonths {
  if (
    billingCycle &&
    String(billingCycle).trim().toLowerCase() !== 'monthly'
  ) {
    return 1;
  }
  if (durationMonths == null) return 1;
  if (isAllowedDurationMonths(durationMonths)) {
    return Number(durationMonths) as SubscriptionDurationMonths;
  }
  return 1;
}

export function calculateMultiMonthPricing(
  monthlyPriceCents: number,
  durationMonths?: number | null,
  billingCycle?: string,
) {
  const months = normalizeDurationMonths(durationMonths, billingCycle);
  const tier =
    SUBSCRIPTION_DURATION_TIERS.find((item) => item.months === months) ||
    SUBSCRIPTION_DURATION_TIERS[0];
  const unitCents = Math.max(0, Math.round(Number(monthlyPriceCents) || 0));
  const originalTotalCents = unitCents * months;
  const rawDiscountedCents = Math.round(originalTotalCents * tier.discountRate);
  const discountedTotalCents =
    months > 1 && rawDiscountedCents >= 100
      ? Math.floor(rawDiscountedCents / 100) * 100
      : rawDiscountedCents;
  const savingsCents = Math.max(0, originalTotalCents - discountedTotalCents);
  return {
    durationMonths: months,
    discountRate: tier.discountRate,
    discountLabel: tier.discountLabel,
    originalTotalCents,
    discountedTotalCents,
    savingsCents,
    effectiveMonthlyPriceCents: Math.round(discountedTotalCents / months),
  };
}

export function calculateSubscriptionExpiry(
  billingCycle: string,
  baseDate: Date,
  durationMonths?: number | null,
): Date | null {
  const normalizedCycle = String(billingCycle || '').toLowerCase();
  const days = BILLING_CYCLE_DAYS[normalizedCycle];
  if (days == null) return null;
  const multiplier =
    normalizedCycle === 'monthly'
      ? normalizeDurationMonths(durationMonths, normalizedCycle)
      : 1;
  return new Date(baseDate.getTime() + days * multiplier * 24 * 60 * 60 * 1000);
}

export function isPlanCurrentlyEffective(
  plan: any,
  now = new Date(),
): boolean {
  if (!plan || plan.status !== 'active') return false;
  if (plan.effectiveStartAt) {
    const start = new Date(plan.effectiveStartAt);
    if (!Number.isNaN(start.getTime()) && now < start) return false;
  }
  if (plan.effectiveEndAt) {
    const end = new Date(plan.effectiveEndAt);
    if (!Number.isNaN(end.getTime()) && now > end) return false;
  }
  return true;
}

export function resolvePlanPricing(plan: any, now = new Date()) {
  const originalPrice = Math.max(0, Number(plan?.price || 0));
  const rawDiscount =
    plan?.discountPrice != null ? Number(plan.discountPrice) : null;
  const hasValidDiscountPrice =
    rawDiscount != null &&
    Number.isFinite(rawDiscount) &&
    rawDiscount >= 0 &&
    rawDiscount < originalPrice;

  let withinDiscountWindow = true;
  if (plan?.discountStartAt) {
    const dStart = new Date(plan.discountStartAt);
    if (!Number.isNaN(dStart.getTime()) && now < dStart) {
      withinDiscountWindow = false;
    }
  }
  if (plan?.discountEndAt) {
    const dEnd = new Date(plan.discountEndAt);
    if (!Number.isNaN(dEnd.getTime()) && now > dEnd) {
      withinDiscountWindow = false;
    }
  }

  const discountActive = hasValidDiscountPrice && withinDiscountWindow;
  const effectivePrice = discountActive ? rawDiscount! : originalPrice;

  return {
    originalPrice,
    discountPrice: rawDiscount,
    discountActive,
    effectivePrice,
    originalPriceCents: Math.round(originalPrice * 100),
    effectivePriceCents: Math.round(effectivePrice * 100),
  };
}

export function calculateUpgradeProration(
  currentSub: any,
  targetPlan: any,
  now = new Date(),
  fallbackPaidCents?: number,
  durationMonths?: number | null,
) {
  const targetPricing = resolvePlanPricing(targetPlan, now);
  const multiMonth = calculateMultiMonthPricing(
    targetPricing.effectivePriceCents,
    durationMonths,
    targetPlan?.billingCycle,
  );
  const targetPriceCents = multiMonth.discountedTotalCents;

  const isSamePlan =
    currentSub?.planId === targetPlan.id ||
    currentSub?.plan?.code === targetPlan.code;
  const currentPrice = Number(currentSub?.plan?.price || 0);
  const currentActivePaid =
    currentSub &&
    currentSub.status === 'active' &&
    !isSamePlan &&
    currentPrice > 0 &&
    (!currentSub.expiredAt || new Date(currentSub.expiredAt) > now);

  if (!currentActivePaid || targetPriceCents <= 0) {
    return {
      isUpgrade: Boolean(currentSub && !isSamePlan && targetPriceCents > 0),
      isRenewal: isSamePlan,
      durationMonths: multiMonth.durationMonths,
      discountRate: multiMonth.discountRate,
      originalTotalCents: multiMonth.originalTotalCents,
      discountedTotalCents: multiMonth.discountedTotalCents,
      savingsCents: multiMonth.savingsCents,
      deductionCents: 0,
      deductionAmount: 0,
      payableCents: targetPriceCents,
      payableAmount: targetPriceCents / 100,
      remainingDays: 0,
      totalDays: 0,
    };
  }

  const hasExplicitZeroPaid = currentSub.lastPaidAmountCents === 0;
  const basePaidCents = hasExplicitZeroPaid
    ? 0
    : Number(currentSub.lastPaidAmountCents || 0) > 0
      ? Number(currentSub.lastPaidAmountCents)
      : typeof fallbackPaidCents === 'number' && fallbackPaidCents > 0
        ? fallbackPaidCents
        : resolvePlanPricing(
            currentSub.plan,
            currentSub.startedAt ? new Date(currentSub.startedAt) : now,
          ).effectivePriceCents;

  let deductionCents = 0;
  let remainingDays = 0;
  let totalDays = 0;

  if (!currentSub.expiredAt) {
    deductionCents = basePaidCents;
  } else {
    const startMs = new Date(currentSub.startedAt).getTime();
    const endMs = new Date(currentSub.expiredAt).getTime();
    const nowMs = now.getTime();
    const totalMs = Math.max(1, endMs - startMs);
    const remainingMs = Math.max(0, endMs - nowMs);
    const ratio = Math.min(1, remainingMs / totalMs);
    totalDays = Math.max(1, Math.ceil(totalMs / (24 * 60 * 60 * 1000)));
    remainingDays = Math.max(0, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
    deductionCents = Math.floor(basePaidCents * ratio);
  }

  const appliedDeductionCents = Math.min(deductionCents, targetPriceCents);
  const payableCents = Math.max(0, targetPriceCents - appliedDeductionCents);

  return {
    isUpgrade: true,
    isRenewal: false,
    durationMonths: multiMonth.durationMonths,
    discountRate: multiMonth.discountRate,
    originalTotalCents: multiMonth.originalTotalCents,
    discountedTotalCents: multiMonth.discountedTotalCents,
    savingsCents: multiMonth.savingsCents,
    deductionCents: appliedDeductionCents,
    deductionAmount: Math.round(appliedDeductionCents) / 100,
    payableCents,
    payableAmount: Math.round(payableCents) / 100,
    remainingDays,
    totalDays,
  };
}
