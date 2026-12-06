import api from './api';
import type { TechnicianSubscription } from '../contexts/authTypes';

export type PlanCode = 'free' | 'starter' | 'advanced' | 'ultimate';

export interface PlanFeature {
  code: string;
  name: string;
  description: string;
}

export interface UpgradePreview {
  deductionAmount?: number;
  deductionCents?: number;
  payableAmount?: number;
  payableCents?: number;
  remainingDays?: number;
  isUpgrade?: boolean;
  isRenewal?: boolean;
}

export interface PlanDefinition {
  id?: number;
  code: string;
  templateCode?: string | null;
  name: string;
  price: number;
  effectivePrice: number;
  originalPrice: number;
  hasDiscount: boolean;
  billingCycle: string;
  maxCustomers: number | null;
  maxMonthlyBookings: number | null;
  maxWorks?: number | null;
  maxStorageBytes?: number | null;
  maxMarketingExports?: number | null;
  maxMonthlySms?: number | null;
  maxEmployees?: number | null;
  targetStage?: string | null;
  description?: string | null;
  features: PlanFeature[];
  featureLabels: string[];
  metrics: Array<{ key: string; label: string; value: string; text: string }>;
  isRecommended?: boolean;
  badgeText?: string | null;
  highlights: string[];
  upgradePreview?: UpgradePreview | null;
}

export interface SubscriptionPlanApiItem {
  id: number;
  name: string;
  code: string;
  templateCode?: string | null;
  price: number;
  discountPrice?: number | null;
  discountActive?: boolean;
  effectivePrice?: number;
  originalPrice?: number;
  hasDiscount?: boolean;
  billingCycle: string;
  maxCustomers: number | null;
  maxMonthlyBookings: number | null;
  maxWorks: number | null;
  maxStorageBytes: number | null;
  maxMarketingExports: number | null;
  maxMonthlySms: number | null;
  maxEmployees: number | null;
  targetStage: string | null;
  description: string | null;
  features: string | string[] | null;
  featureLabels?: string[];
  metrics?: Array<{ key: string; label: string; value: string; text: string }>;
  isRecommended?: boolean;
  badgeText?: string | null;
  status: string;
  upgradePreview?: UpgradePreview | null;
}

export interface UsageMetricItem {
  key: string;
  label: string;
  used: number;
  limit: number | null;
  usedText: string;
  limitText: string;
  percent: number;
}

export interface CurrentSubscriptionDetail {
  planCode: string;
  planName: string;
  status: string;
  startedAt?: string | null;
  expiredAt?: string | null;
  remainingDays: number | null;
  usageItems: UsageMetricItem[];
}

export interface DurationOption {
  months: number;
  label: string;
  discountRate: number;
  discountLabel: string;
  originalTotalCents: number;
  discountedTotalCents: number;
  deductionCents: number;
  payableCents: number;
  savingsCents: number;
  totalText: string;
  originalTotalText: string;
  payableText: string;
  savingsText: string;
  monthlyAvgText: string;
  estimatedExpiryText: string;
}

export interface SubscriptionPaymentOrder {
  id: number;
  paymentNo: string;
  amountCents: number;
  amount: number;
  status: string;
  tradeType?: 'jsapi' | 'native';
  codeUrl?: string | null;
  providerPayload?: {
    codeUrl?: string;
    mock?: boolean;
    tradeType?: string;
    durationMonths?: number;
    deductionCents?: number;
  } | null;
  zeroPayUpgraded?: boolean;
  paid?: boolean;
  durationMonths?: number;
  deductionAmount?: number;
  unavailableReason?: string | null;
}

export interface SubscriptionPaymentStatusResponse {
  paid: boolean;
  payment: SubscriptionPaymentOrder;
}

const PLAN_ORDER: PlanCode[] = ['free', 'starter', 'advanced', 'ultimate'];
const PLAN_NAMES: Record<PlanCode, string> = {
  free: '自由美甲师',
  starter: '资深美甲师',
  advanced: '高级美甲师',
  ultimate: '品牌工作室',
};

const FEATURE_NAMES: Record<string, string> = {
  basic_profile: '个人主页展示',
  customer_management: '专属客户档案',
  booking: '线上预约管理',
  works: '原创作品管理',
  branding: '高级主页展示',
  basic_insights: '基础经营概览',
  monthly_insights: '月度经营分析',
  insights: '深度经营分析',
  basic_export: '宣传素材导出',
  full_export: '全量高清导出',
  repurchase_reminder: '客户复购提醒',
  smart_repurchase: '智能复购运营',
  customer_segmentation: '客户分层标签',
  quick_quote: '快捷报价单',
  team_management: '多手艺人协作',
  team_branding: '工作室品牌主页',
  team_insights: '团队经营分析',
  automation: '自动化运营',
};

export const DURATION_TIERS = [
  { months: 1, label: '1个月', discountRate: 1, discountLabel: '' },
  { months: 3, label: '3个月', discountRate: 0.95, discountLabel: '95折' },
  { months: 6, label: '6个月', discountRate: 0.9, discountLabel: '9折' },
  { months: 12, label: '12个月', discountRate: 0.85, discountLabel: '85折' },
] as const;

export function formatFen(cents: number): string {
  const yuan = Math.max(0, cents) / 100;
  return Number.isInteger(yuan) ? String(yuan) : yuan.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

function formatStorage(bytes?: number | null): string {
  if (bytes == null) return '不限';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${Number((mb / 1024).toFixed(1))}GB`;
  return `${Math.round(mb)}MB`;
}

function parseFeatures(value: SubscriptionPlanApiItem['features']): string[] {
  if (Array.isArray(value)) return value;
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function mapPlan(plan: SubscriptionPlanApiItem): PlanDefinition {
  const effectivePrice =
    typeof plan.effectivePrice === 'number' ? plan.effectivePrice : Number(plan.price) || 0;
  const originalPrice =
    typeof plan.originalPrice === 'number' ? plan.originalPrice : Number(plan.price) || 0;
  const hasDiscount = Boolean((plan.hasDiscount || plan.discountActive) && effectivePrice < originalPrice);
  const features = parseFeatures(plan.features).map((code) => ({
    code,
    name: FEATURE_NAMES[code] || code,
    description: '',
  }));
  const featureLabels = Array.isArray(plan.featureLabels) && plan.featureLabels.length
    ? plan.featureLabels
    : features.map((f) => f.name);
  const metrics = Array.isArray(plan.metrics) && plan.metrics.length
    ? plan.metrics
    : [
        { key: 'customers', label: '活跃客户', value: plan.maxCustomers == null ? '不限' : `${plan.maxCustomers} 位`, text: plan.maxCustomers == null ? '活跃客户不限' : `${plan.maxCustomers} 位活跃客户` },
        { key: 'monthlyBookings', label: '本月预约', value: plan.maxMonthlyBookings == null ? '不限' : `${plan.maxMonthlyBookings} 单`, text: plan.maxMonthlyBookings == null ? '每月预约不限' : `${plan.maxMonthlyBookings} 单/月预约` },
        { key: 'works', label: '作品上限', value: plan.maxWorks == null ? '不限' : `${plan.maxWorks} 款`, text: plan.maxWorks == null ? '作品数量不限' : `${plan.maxWorks} 款作品上限` },
        { key: 'storage', label: '存储空间', value: formatStorage(plan.maxStorageBytes), text: `${formatStorage(plan.maxStorageBytes)} 存储空间` },
      ];
  const highlights = [
    ...metrics.map((m) => m.text),
    ...featureLabels,
  ].filter((item, idx, arr) => Boolean(item) && arr.indexOf(item) === idx);

  return {
    ...plan,
    code: String(plan.code || 'free').toLowerCase(),
    effectivePrice,
    originalPrice,
    hasDiscount,
    features,
    featureLabels,
    metrics,
    isRecommended: Boolean(plan.isRecommended),
    badgeText: plan.badgeText || null,
    highlights,
    upgradePreview: plan.upgradePreview ?? null,
  };
}

export function getCurrentPlan(
  subscription?: TechnicianSubscription | null,
): PlanDefinition {
  const code =
    subscription?.status === 'active' &&
    PLAN_ORDER.includes(subscription.planCode as PlanCode)
      ? (subscription.planCode as PlanCode)
      : 'free';
  return {
    code,
    name: subscription?.planName || PLAN_NAMES[code],
    price: 0,
    effectivePrice: 0,
    originalPrice: 0,
    hasDiscount: false,
    billingCycle: code === 'free' ? 'free' : 'monthly',
    maxCustomers: null,
    maxMonthlyBookings: null,
    features: [],
    featureLabels: [],
    metrics: [],
    highlights: [],
  };
}

export function getSubscriptionStatusLabel(
  subscription?: TechnicianSubscription | null,
): string {
  if (!subscription) return PLAN_NAMES.free;
  if (['cancelled', 'expired'].includes(subscription.status)) return '已过期';
  const code = PLAN_ORDER.includes(subscription.planCode as PlanCode)
    ? (subscription.planCode as PlanCode)
    : 'free';
  return subscription.planName || PLAN_NAMES[code];
}

export function computeDurationOptions(
  plan: PlanDefinition,
  currentSub: CurrentSubscriptionDetail | null,
): DurationOption[] {
  const monthlyCents = Math.round((plan.effectivePrice || 0) * 100);
  const isRenewal = Boolean(
    currentSub &&
      currentSub.planCode === plan.code &&
      currentSub.status === 'active' &&
      currentSub.expiredAt &&
      new Date(currentSub.expiredAt).getTime() > Date.now(),
  );
  const deductionCents = isRenewal
    ? 0
    : Math.max(
        0,
        Math.round(
          plan.upgradePreview?.deductionCents ??
            (plan.upgradePreview?.deductionAmount ? plan.upgradePreview.deductionAmount * 100 : 0),
        ),
      );
  const baseDate =
    isRenewal && currentSub?.expiredAt ? new Date(currentSub.expiredAt) : new Date();
  const isMonthly = String(plan.billingCycle || '').toLowerCase() === 'monthly';
  const tiers = isMonthly ? DURATION_TIERS : [DURATION_TIERS[0]];

  return tiers.map((tier) => {
    const originalTotalCents = monthlyCents * tier.months;
    const rawDiscountedCents = Math.round(originalTotalCents * tier.discountRate);
    const discountedTotalCents =
      tier.months > 1 && rawDiscountedCents >= 100
        ? Math.floor(rawDiscountedCents / 100) * 100
        : rawDiscountedCents;
    const appliedDeduction = Math.min(discountedTotalCents, deductionCents);
    const payableCents = Math.max(0, discountedTotalCents - appliedDeduction);
    const savingsCents = Math.max(0, originalTotalCents - discountedTotalCents);
    const est = new Date(baseDate);
    if (String(plan.billingCycle || '').toLowerCase() === 'yearly') {
      est.setFullYear(est.getFullYear() + 1);
    } else if (isMonthly) {
      est.setMonth(est.getMonth() + tier.months);
    }
    const estimatedExpiryText =
      String(plan.billingCycle || '').toLowerCase() === 'lifetime'
        ? '永久有效'
        : `${est.getFullYear()}-${String(est.getMonth() + 1).padStart(2, '0')}-${String(est.getDate()).padStart(2, '0')}`;

    return {
      months: tier.months,
      label: isMonthly ? tier.label : plan.billingCycle === 'yearly' ? '1年' : '永久',
      discountRate: tier.discountRate,
      discountLabel: tier.discountLabel,
      originalTotalCents,
      discountedTotalCents,
      deductionCents: appliedDeduction,
      payableCents,
      savingsCents,
      totalText: formatFen(discountedTotalCents),
      originalTotalText: formatFen(originalTotalCents),
      payableText: formatFen(payableCents),
      savingsText: formatFen(savingsCents),
      monthlyAvgText: formatFen(Math.round(discountedTotalCents / tier.months)),
      estimatedExpiryText,
    };
  });
}

function buildUsageItems(raw: any): UsageMetricItem[] {
  const usage = raw?.usage || {};
  const limits = raw?.limits || raw?.plan || {};
  const entries: Array<{
    key: string;
    label: string;
    used: number;
    limit: number | null;
    format?: (n: number) => string;
  }> = [
    { key: 'customers', label: '客户档案', used: Number(usage.customers || 0), limit: limits.maxCustomers ?? null },
    { key: 'monthlyBookings', label: '本月预约', used: Number(usage.monthlyBookings || 0), limit: limits.maxMonthlyBookings ?? null },
    { key: 'works', label: '作品数量', used: Number(usage.works || 0), limit: limits.maxWorks ?? null },
    {
      key: 'storageBytes',
      label: '云存储空间',
      used: Number(usage.storageBytes || 0),
      limit: limits.maxStorageBytes ?? null,
      format: (n) => formatStorage(n),
    },
  ];
  return entries.map((e) => {
    const fmt = e.format || ((n: number) => String(n));
    const percent =
      e.limit && e.limit > 0 ? Math.min(100, Math.round((e.used / e.limit) * 100)) : 0;
    return {
      key: e.key,
      label: e.label,
      used: e.used,
      limit: e.limit,
      usedText: fmt(e.used),
      limitText: e.limit == null ? '不限' : fmt(e.limit),
      percent,
    };
  });
}

export const subscriptionService = {
  async getPlans(): Promise<PlanDefinition[]> {
    const response = await api.get<SubscriptionPlanApiItem[]>('/subscriptions/plans');
    return (Array.isArray(response.data) ? response.data : []).map(mapPlan);
  },

  async getCurrent(): Promise<CurrentSubscriptionDetail> {
    const response = await api.get<any>('/subscriptions/current');
    const data = response.data || {};
    const sub = data.subscription || data;
    const plan = data.plan || sub.plan || {};
    const expiredAt = sub.expiredAt || null;
    let remainingDays: number | null = null;
    if (expiredAt) {
      const diff = new Date(expiredAt).getTime() - Date.now();
      remainingDays = Math.max(0, Math.ceil(diff / (24 * 3600 * 1000)));
    }
    return {
      planCode: String(plan.code || sub.planCode || 'free').toLowerCase(),
      planName: plan.name || sub.planName || PLAN_NAMES.free,
      status: sub.status || 'active',
      startedAt: sub.startedAt || null,
      expiredAt,
      remainingDays,
      usageItems: buildUsageItems(data),
    };
  },

  async createNativePayment(params: {
    planCode: string;
    durationMonths: number;
    idempotencyKey?: string;
  }): Promise<SubscriptionPaymentOrder> {
    const response = await api.post<SubscriptionPaymentOrder>('/subscriptions/pay', {
      planCode: params.planCode,
      durationMonths: params.durationMonths,
      idempotencyKey:
        params.idempotencyKey ||
        `web_native_${params.planCode}_${params.durationMonths}m_${Date.now()}`,
      tradeType: 'native',
    });
    return response.data;
  },

  async getPaymentStatus(paymentNo: string): Promise<SubscriptionPaymentStatusResponse> {
    const response = await api.get<SubscriptionPaymentStatusResponse>(
      `/subscriptions/payments/${encodeURIComponent(paymentNo)}/status`,
    );
    return response.data;
  },

  async cancelPayment(paymentNo: string): Promise<void> {
    await api.post(`/subscriptions/payments/${encodeURIComponent(paymentNo)}/cancel`);
  },

  async confirmMockPayment(paymentNo: string): Promise<SubscriptionPaymentOrder> {
    const response = await api.post<SubscriptionPaymentOrder>('/subscriptions/confirm-mock', {
      paymentNo,
    });
    return response.data;
  },
};
