export type PromoKind = 'service_discount' | 'work_discount' | 'coupon';

export interface PromoServiceRule {
  serviceId: string;
  name: string;
  originalPriceFen: number;
  discountMode: 'rate' | 'price';
  discountRate: number | null;
  promoPriceFen: number | null;
}

export interface PromoWorkRule {
  workId: number;
  title: string;
  originalPriceFen: number;
  discountMode: 'rate' | 'price';
  discountRate: number | null;
  promoPriceFen: number | null;
}

export interface PromoCouponRule {
  couponMode: 'fixed_off' | 'percent_off';
  thresholdFen: number;
  amountOffFen: number | null;
  discountRate: number | null;
  maxDiscountFen: number | null;
}

export interface PromoScheduleRule {
  weekdays: number[];
  timeRangeEnabled: boolean;
  startTime: string;
  endTime: string;
}

export interface PromoAudienceRule {
  type: 'all' | 'new_client' | 'returning_client';
  matchMode: 'any' | 'all';
  minTotalSpendFen: number | null;
  minBookingCount: number | null;
  registeredBefore: string | null;
  minRegisteredDays: number | null;
}

export interface PromoLimitsRule {
  perUserLimit: number;
  totalQuota: number;
}

export interface PromoConfig {
  enabled: boolean;
  promoKind: PromoKind;
  serviceRules: PromoServiceRule[];
  workRules: PromoWorkRule[];
  couponRule: PromoCouponRule;
  scheduleRule: PromoScheduleRule;
  audience: PromoAudienceRule;
  limits: PromoLimitsRule;
}

export interface PromoSnapshot {
  activityId: number;
  title: string;
  promoKind: PromoKind;
  formulaText: string;
  originalAmountFen: number;
  discountAmountFen: number;
  finalAmountFen: number;
  capturedAt: string;
}

export interface PromoMatchLineInput {
  servicePublicId?: string;
  name?: string;
  unitPriceFen?: number;
  quantity?: number;
}

export interface PromoClientStats {
  completedOrderCount: number;
  activeOrderCount: number;
  totalSpendFen: number;
  registeredAt: Date | null;
}

export interface MatchedPromoItem {
  activityId: number;
  title: string;
  promoKind: PromoKind;
  discountFen: number;
  originalAmountFen: number;
  finalAmountFen: number;
  formulaText: string;
  summary: string;
  audienceType: PromoAudienceRule['type'];
  unverifiedAudience?: boolean;
  snapshot: PromoSnapshot;
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const WEEKDAY_LABELS = ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日'];

export function defaultPromoConfig(): PromoConfig {
  return {
    enabled: false,
    promoKind: 'service_discount',
    serviceRules: [],
    workRules: [],
    couponRule: {
      couponMode: 'fixed_off',
      thresholdFen: 0,
      amountOffFen: null,
      discountRate: null,
      maxDiscountFen: null,
    },
    scheduleRule: {
      weekdays: [],
      timeRangeEnabled: false,
      startTime: '10:00',
      endTime: '18:00',
    },
    audience: {
      type: 'all',
      matchMode: 'any',
      minTotalSpendFen: null,
      minBookingCount: null,
      registeredBefore: null,
      minRegisteredDays: null,
    },
    limits: {
      perUserLimit: 1,
      totalQuota: 0,
    },
  };
}

function toIntOrNull(value: unknown, min = 0, max = 100000000): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return null;
  return Math.max(min, Math.min(max, n));
}

function toRateOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n < 1 || n > 99) return null;
  return n;
}

export function formatYuanText(fen: number): string {
  const yuan = Math.max(0, Math.round(Number(fen || 0))) / 100;
  return yuan.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
}

export function formatRateText(rate: number): string {
  const zhe = rate / 10;
  return `${Number.isInteger(zhe) ? zhe.toFixed(0) : zhe.toFixed(1)}折`;
}

export function parsePromoConfig(
  raw?: string | Record<string, unknown> | null,
): PromoConfig {
  const base = defaultPromoConfig();
  if (!raw) return base;

  let parsed: any = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return base;
    }
  }
  if (!parsed || typeof parsed !== 'object') return base;

  const promoKind: PromoKind =
    parsed.promoKind === 'work_discount' || parsed.promoKind === 'coupon'
      ? parsed.promoKind
      : 'service_discount';

  const serviceRules: PromoServiceRule[] = Array.isArray(parsed.serviceRules)
    ? parsed.serviceRules
        .map((r: any) => {
          const serviceId = String(r?.serviceId || '').trim();
          if (!serviceId) return null;
          const discountMode = r?.discountMode === 'price' ? 'price' : 'rate';
          return {
            serviceId,
            name: String(r?.name || '').trim().slice(0, 80),
            originalPriceFen: Math.max(0, Math.round(Number(r?.originalPriceFen) || 0)),
            discountMode,
            discountRate: discountMode === 'rate' ? toRateOrNull(r?.discountRate) : null,
            promoPriceFen: discountMode === 'price' ? toIntOrNull(r?.promoPriceFen, 0) : null,
          };
        })
        .filter(Boolean)
        .slice(0, 50)
    : [];

  const workRules: PromoWorkRule[] = Array.isArray(parsed.workRules)
    ? parsed.workRules
        .map((r: any) => {
          const workId = Math.round(Number(r?.workId));
          if (!Number.isFinite(workId) || workId <= 0) return null;
          const discountMode = r?.discountMode === 'price' ? 'price' : 'rate';
          return {
            workId,
            title: String(r?.title || '').trim().slice(0, 80),
            originalPriceFen: Math.max(0, Math.round(Number(r?.originalPriceFen) || 0)),
            discountMode,
            discountRate: discountMode === 'rate' ? toRateOrNull(r?.discountRate) : null,
            promoPriceFen: discountMode === 'price' ? toIntOrNull(r?.promoPriceFen, 0) : null,
          };
        })
        .filter(Boolean)
        .slice(0, 50)
    : [];

  const rawCoupon = parsed.couponRule || {};
  const couponMode = rawCoupon.couponMode === 'percent_off' ? 'percent_off' : 'fixed_off';
  const couponRule: PromoCouponRule = {
    couponMode,
    thresholdFen: Math.max(0, Math.round(Number(rawCoupon.thresholdFen) || 0)),
    amountOffFen: couponMode === 'fixed_off' ? toIntOrNull(rawCoupon.amountOffFen, 1) : null,
    discountRate: couponMode === 'percent_off' ? toRateOrNull(rawCoupon.discountRate) : null,
    maxDiscountFen:
      couponMode === 'percent_off' ? toIntOrNull(rawCoupon.maxDiscountFen, 0) : null,
  };

  const rawSchedule = parsed.scheduleRule || {};
  const weekdays: number[] = Array.isArray(rawSchedule.weekdays)
    ? Array.from(
        new Set<number>(
          rawSchedule.weekdays
            .map((d: any) => Math.round(Number(d)))
            .filter((d: number) => d >= 1 && d <= 7),
        ),
      ).sort((a, b) => a - b)
    : [];
  const startTime = TIME_RE.test(String(rawSchedule.startTime || ''))
    ? String(rawSchedule.startTime)
    : '10:00';
  const endTime = TIME_RE.test(String(rawSchedule.endTime || ''))
    ? String(rawSchedule.endTime)
    : '18:00';
  const scheduleRule: PromoScheduleRule = {
    weekdays,
    timeRangeEnabled: Boolean(rawSchedule.timeRangeEnabled),
    startTime,
    endTime,
  };

  const rawAudience = parsed.audience || {};
  const audienceType =
    rawAudience.type === 'new_client' || rawAudience.type === 'returning_client'
      ? rawAudience.type
      : 'all';
  const registeredBefore = DATE_RE.test(String(rawAudience.registeredBefore || ''))
    ? String(rawAudience.registeredBefore)
    : null;
  const audience: PromoAudienceRule = {
    type: audienceType,
    matchMode: rawAudience.matchMode === 'all' ? 'all' : 'any',
    minTotalSpendFen: toIntOrNull(rawAudience.minTotalSpendFen, 0),
    minBookingCount: toIntOrNull(rawAudience.minBookingCount, 0, 9999),
    registeredBefore,
    minRegisteredDays: toIntOrNull(rawAudience.minRegisteredDays, 0, 36500),
  };

  const rawLimits = parsed.limits || {};
  const perUserLimit = Math.max(
    0,
    Math.min(999, Math.round(Number(rawLimits.perUserLimit ?? 1) || 0)),
  );
  const totalQuota = Math.max(
    0,
    Math.min(100000, Math.round(Number(rawLimits.totalQuota ?? 0) || 0)),
  );

  return {
    enabled: Boolean(parsed.enabled),
    promoKind,
    serviceRules,
    workRules,
    couponRule,
    scheduleRule,
    audience,
    limits: { perUserLimit, totalQuota },
  };
}

export function validatePromoConfig(config: PromoConfig): string | null {
  if (!config.enabled) return null;

  if (config.promoKind === 'service_discount') {
    if (!config.serviceRules.length) {
      return '请至少选择 1 项参与优惠的基础服务';
    }
    for (const rule of config.serviceRules) {
      if (rule.discountMode === 'rate') {
        if (!rule.discountRate || rule.discountRate < 1 || rule.discountRate > 99) {
          return `请为「${rule.name || '服务'}」设置有效的折扣比例（1-99%）`;
        }
      } else {
        if (rule.promoPriceFen == null || rule.promoPriceFen < 0) {
          return `请为「${rule.name || '服务'}」设置有效的活动价`;
        }
        if (rule.originalPriceFen > 0 && rule.promoPriceFen >= rule.originalPriceFen) {
          return `「${rule.name || '服务'}」的活动价需低于原价`;
        }
      }
    }
  } else if (config.promoKind === 'work_discount') {
    if (!config.workRules.length) {
      return '请至少选择 1 个参与优惠的作品';
    }
    for (const rule of config.workRules) {
      if (rule.discountMode === 'rate') {
        if (!rule.discountRate || rule.discountRate < 1 || rule.discountRate > 99) {
          return `请为「${rule.title || '作品'}」设置有效的折扣比例（1-99%）`;
        }
      } else {
        if (rule.promoPriceFen == null || rule.promoPriceFen < 0) {
          return `请为「${rule.title || '作品'}」设置有效的活动价`;
        }
        if (rule.originalPriceFen > 0 && rule.promoPriceFen >= rule.originalPriceFen) {
          return `「${rule.title || '作品'}」的活动价需低于原价`;
        }
      }
    }
  } else if (config.promoKind === 'coupon') {
    if (config.couponRule.couponMode === 'fixed_off') {
      if (!config.couponRule.amountOffFen || config.couponRule.amountOffFen <= 0) {
        return '请填写有效的立减金额';
      }
      if (
        config.couponRule.thresholdFen > 0 &&
        config.couponRule.amountOffFen >= config.couponRule.thresholdFen
      ) {
        return '满减金额需小于消费门槛';
      }
    } else {
      if (
        !config.couponRule.discountRate ||
        config.couponRule.discountRate < 1 ||
        config.couponRule.discountRate > 99
      ) {
        return '请设置有效的折扣券比例（1-99%）';
      }
    }
  }

  if (config.scheduleRule.timeRangeEnabled) {
    if (!TIME_RE.test(config.scheduleRule.startTime) || !TIME_RE.test(config.scheduleRule.endTime)) {
      return '请设置有效的每日可用时段';
    }
    if (toMinutes(config.scheduleRule.startTime) >= toMinutes(config.scheduleRule.endTime)) {
      return '可用时段结束时间需晚于开始时间';
    }
  }

  if (config.audience.type === 'returning_client') {
    const hasCondition =
      (config.audience.minTotalSpendFen != null && config.audience.minTotalSpendFen > 0) ||
      (config.audience.minBookingCount != null && config.audience.minBookingCount > 0) ||
      Boolean(config.audience.registeredBefore) ||
      (config.audience.minRegisteredDays != null && config.audience.minRegisteredDays > 0);
    if (!hasCondition) {
      return '老客专享需至少配置 1 项老客门槛条件';
    }
  }

  return null;
}

function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function matchScheduleRule(
  rule: PromoScheduleRule,
  serviceDate?: string,
  startTime?: string,
): { matched: boolean; reason?: string } {
  if (serviceDate && DATE_RE.test(serviceDate) && rule.weekdays.length > 0) {
    const d = new Date(`${serviceDate}T00:00:00+08:00`);
    if (!Number.isNaN(d.getTime())) {
      const jsDay = d.getDay();
      const isoDay = jsDay === 0 ? 7 : jsDay;
      if (!rule.weekdays.includes(isoDay)) {
        const labels = rule.weekdays.map((w) => WEEKDAY_LABELS[w]).join('、');
        return { matched: false, reason: `仅限${labels}可用` };
      }
    }
  }

  if (rule.timeRangeEnabled && startTime && TIME_RE.test(startTime)) {
    const mins = toMinutes(startTime);
    const startMins = toMinutes(rule.startTime);
    const endMins = toMinutes(rule.endTime);
    if (mins < startMins || mins > endMins) {
      return {
        matched: false,
        reason: `仅限每日 ${rule.startTime}-${rule.endTime} 可用`,
      };
    }
  }

  return { matched: true };
}

export function matchAudienceRule(
  rule: PromoAudienceRule,
  clientStats: PromoClientStats | null | undefined,
  options?: { allowUnverified?: boolean; now?: Date },
): { matched: boolean; unverified?: boolean; reason?: string } {
  if (rule.type === 'all') {
    return { matched: true };
  }

  if (!clientStats) {
    if (options?.allowUnverified) {
      return { matched: true, unverified: true };
    }
    return {
      matched: false,
      reason: rule.type === 'new_client' ? '仅限新客可用' : '仅限老客专享',
    };
  }

  if (rule.type === 'new_client') {
    const isNew =
      clientStats.completedOrderCount === 0 && clientStats.activeOrderCount === 0;
    return isNew
      ? { matched: true }
      : { matched: false, reason: '仅限首次预约的新客使用' };
  }

  // returning_client
  const now = options?.now ?? new Date();
  const checks: boolean[] = [];

  if (rule.minTotalSpendFen != null && rule.minTotalSpendFen > 0) {
    checks.push(clientStats.totalSpendFen >= rule.minTotalSpendFen);
  }
  if (rule.minBookingCount != null && rule.minBookingCount > 0) {
    checks.push(clientStats.completedOrderCount >= rule.minBookingCount);
  }
  if (rule.registeredBefore) {
    const cutoff = new Date(`${rule.registeredBefore}T23:59:59+08:00`);
    checks.push(
      Boolean(
        clientStats.registeredAt &&
          !Number.isNaN(cutoff.getTime()) &&
          clientStats.registeredAt.getTime() <= cutoff.getTime(),
      ),
    );
  }
  if (rule.minRegisteredDays != null && rule.minRegisteredDays > 0) {
    if (clientStats.registeredAt) {
      const days = Math.floor(
        (now.getTime() - clientStats.registeredAt.getTime()) / 86400000,
      );
      checks.push(days >= rule.minRegisteredDays);
    } else {
      checks.push(false);
    }
  }

  if (!checks.length) {
    return clientStats.completedOrderCount >= 1
      ? { matched: true }
      : { matched: false, reason: '仅限老客专享' };
  }

  const passed =
    rule.matchMode === 'all' ? checks.every(Boolean) : checks.some(Boolean);
  return passed
    ? { matched: true }
    : { matched: false, reason: '暂未满足老客专享门槛' };
}

export function calculatePromoDiscount(
  activity: { id: number; title: string; promoConfig: PromoConfig },
  input: {
    items: PromoMatchLineInput[];
    sourceWorkId?: number | null;
    sourceWorkPriceFen?: number | null;
    subtotalFen?: number;
  },
): {
  discountFen: number;
  originalAmountFen: number;
  finalAmountFen: number;
  formulaText: string;
  summary: string;
} | null {
  const cfg = activity.promoConfig;
  if (!cfg.enabled) return null;

  const itemsTotalFen = input.items.reduce(
    (sum, item) =>
      sum + Math.max(0, Math.round(item.unitPriceFen || 0)) * Math.max(1, Math.round(item.quantity || 1)),
    0,
  );
  const baseSubtotalFen =
    input.subtotalFen != null && input.subtotalFen > 0
      ? Math.round(input.subtotalFen)
      : itemsTotalFen;

  if (cfg.promoKind === 'service_discount') {
    const ruleMap = new Map(cfg.serviceRules.map((r) => [r.serviceId, r]));
    let discountFen = 0;
    const matchedLabels: string[] = [];

    for (const item of input.items) {
      if (!item.servicePublicId) continue;
      const rule = ruleMap.get(item.servicePublicId);
      if (!rule) continue;
      const unitFen = Math.max(0, Math.round(item.unitPriceFen || 0));
      const qty = Math.max(1, Math.round(item.quantity || 1));
      let unitDiscount = 0;
      if (rule.discountMode === 'rate' && rule.discountRate) {
        const discountedUnit = Math.round((unitFen * rule.discountRate) / 100);
        unitDiscount = Math.max(0, unitFen - discountedUnit);
        matchedLabels.push(`${rule.name || item.name || '服务'} ${formatRateText(rule.discountRate)}`);
      } else if (rule.discountMode === 'price' && rule.promoPriceFen != null) {
        unitDiscount = Math.max(0, unitFen - rule.promoPriceFen);
        matchedLabels.push(`${rule.name || item.name || '服务'} 活动价¥${formatYuanText(rule.promoPriceFen)}`);
      }
      discountFen += unitDiscount * qty;
    }

    if (discountFen <= 0) return null;
    const clampedDiscount = Math.min(baseSubtotalFen || discountFen, discountFen);
    const originalAmountFen = Math.max(baseSubtotalFen, clampedDiscount);
    const formulaText =
      matchedLabels.length === 1
        ? matchedLabels[0]
        : `${matchedLabels.length} 项指定服务优惠`;
    return {
      discountFen: clampedDiscount,
      originalAmountFen,
      finalAmountFen: Math.max(0, originalAmountFen - clampedDiscount),
      formulaText,
      summary: `${formulaText}，立减 ¥${formatYuanText(clampedDiscount)}`,
    };
  }

  if (cfg.promoKind === 'work_discount') {
    if (!input.sourceWorkId) return null;
    const rule = cfg.workRules.find((r) => r.workId === Number(input.sourceWorkId));
    if (!rule) return null;
    const originalAmountFen =
      input.sourceWorkPriceFen != null && input.sourceWorkPriceFen > 0
        ? Math.round(input.sourceWorkPriceFen)
        : baseSubtotalFen > 0
          ? baseSubtotalFen
          : rule.originalPriceFen;
    if (originalAmountFen <= 0) return null;

    let discountFen = 0;
    let formulaText = '';
    if (rule.discountMode === 'rate' && rule.discountRate) {
      const discounted = Math.round((originalAmountFen * rule.discountRate) / 100);
      discountFen = Math.max(0, originalAmountFen - discounted);
      formulaText = `指定作品 ${formatRateText(rule.discountRate)}`;
    } else if (rule.discountMode === 'price' && rule.promoPriceFen != null) {
      discountFen = Math.max(0, originalAmountFen - rule.promoPriceFen);
      formulaText = `指定作品活动价 ¥${formatYuanText(rule.promoPriceFen)}`;
    }
    if (discountFen <= 0) return null;
    return {
      discountFen,
      originalAmountFen,
      finalAmountFen: Math.max(0, originalAmountFen - discountFen),
      formulaText,
      summary: `${formulaText}，立减 ¥${formatYuanText(discountFen)}`,
    };
  }

  if (cfg.promoKind === 'coupon') {
    const originalAmountFen =
      input.sourceWorkPriceFen != null && input.sourceWorkPriceFen > 0
        ? Math.round(input.sourceWorkPriceFen)
        : baseSubtotalFen;
    if (originalAmountFen <= 0) return null;
    const { couponMode, thresholdFen, amountOffFen, discountRate, maxDiscountFen } =
      cfg.couponRule;
    if (originalAmountFen < thresholdFen) return null;

    let discountFen = 0;
    let formulaText = '';
    const thresholdPrefix =
      thresholdFen > 0 ? `满¥${formatYuanText(thresholdFen)}` : '无门槛';

    if (couponMode === 'fixed_off' && amountOffFen && amountOffFen > 0) {
      discountFen = Math.min(originalAmountFen, amountOffFen);
      formulaText = `${thresholdPrefix}减¥${formatYuanText(amountOffFen)}`;
    } else if (couponMode === 'percent_off' && discountRate) {
      const rawDiscount =
        originalAmountFen - Math.round((originalAmountFen * discountRate) / 100);
      const capped =
        maxDiscountFen && maxDiscountFen > 0
          ? Math.min(rawDiscount, maxDiscountFen)
          : rawDiscount;
      discountFen = Math.min(originalAmountFen, Math.max(0, capped));
      formulaText = `${thresholdPrefix}享${formatRateText(discountRate)}${
        maxDiscountFen && maxDiscountFen > 0
          ? `（最高减¥${formatYuanText(maxDiscountFen)}）`
          : ''
      }`;
    }

    if (discountFen <= 0) return null;
    return {
      discountFen,
      originalAmountFen,
      finalAmountFen: Math.max(0, originalAmountFen - discountFen),
      formulaText,
      summary: `${formulaText}，立减 ¥${formatYuanText(discountFen)}`,
    };
  }

  return null;
}

export function buildPromoSnapshot(params: {
  activityId: number;
  title: string;
  promoKind: PromoKind;
  formulaText: string;
  originalAmountFen: number;
  discountAmountFen: number;
  finalAmountFen: number;
  capturedAt?: Date;
}): PromoSnapshot {
  return {
    activityId: params.activityId,
    title: params.title,
    promoKind: params.promoKind,
    formulaText: params.formulaText,
    originalAmountFen: params.originalAmountFen,
    discountAmountFen: params.discountAmountFen,
    finalAmountFen: params.finalAmountFen,
    capturedAt: (params.capturedAt ?? new Date()).toISOString(),
  };
}

export function sortMatchedPromos(items: MatchedPromoItem[]): MatchedPromoItem[] {
  const kindPriority = (kind: PromoKind) =>
    kind === 'service_discount' || kind === 'work_discount' ? 2 : 1;
  return [...items].sort((a, b) => {
    if (b.discountFen !== a.discountFen) return b.discountFen - a.discountFen;
    const pDiff = kindPriority(b.promoKind) - kindPriority(a.promoKind);
    if (pDiff !== 0) return pDiff;
    return a.activityId - b.activityId;
  });
}

export function summarizePromoConfigText(cfg: PromoConfig): string {
  if (!cfg.enabled) return '';
  if (cfg.promoKind === 'service_discount') {
    const count = cfg.serviceRules.length;
    if (!count) return '指定服务优惠';
    const first = cfg.serviceRules[0];
    const detail =
      first.discountMode === 'rate' && first.discountRate
        ? formatRateText(first.discountRate)
        : first.promoPriceFen != null
          ? `¥${formatYuanText(first.promoPriceFen)}`
          : '优惠价';
    return count === 1 ? `${first.name || '指定服务'} ${detail}` : `${count} 项服务优惠`;
  }
  if (cfg.promoKind === 'work_discount') {
    const count = cfg.workRules.length;
    if (!count) return '指定作品优惠';
    const first = cfg.workRules[0];
    const detail =
      first.discountMode === 'rate' && first.discountRate
        ? formatRateText(first.discountRate)
        : first.promoPriceFen != null
          ? `¥${formatYuanText(first.promoPriceFen)}`
          : '优惠价';
    return count === 1 ? `${first.title || '指定作品'} ${detail}` : `${count} 款作品优惠`;
  }
  const { couponMode, thresholdFen, amountOffFen, discountRate } = cfg.couponRule;
  const prefix = thresholdFen > 0 ? `满¥${formatYuanText(thresholdFen)}` : '无门槛';
  if (couponMode === 'fixed_off' && amountOffFen) {
    return `${prefix}减¥${formatYuanText(amountOffFen)}`;
  }
  if (couponMode === 'percent_off' && discountRate) {
    return `${prefix}享${formatRateText(discountRate)}`;
  }
  return '优惠券活动';
}
