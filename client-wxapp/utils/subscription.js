const FEATURE_LABELS = {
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
  referral_5_percent: '客户邀请与5%美甲基金'
};

const ENTITLEMENT_META = {
  customers: { label: '活跃客户' },
  monthlyBookings: { label: '本月预约' },
  works: { label: '作品' },
  storage: { label: '存储空间', format: formatBytes },
  marketingExports: { label: '本月宣传导出' },
  monthlySms: { label: '本月短信' },
  employees: { label: '员工账号' },
  bookingPages: { label: '预约页面' }
};

const SOLO_CORE_ENTITLEMENTS = [
  'customers',
  'monthlyBookings',
  'works',
  'storage',
  'marketingExports',
  'monthlySms'
];

const PLAN_LEVEL_ORDER = ['free', 'starter', 'advanced', 'ultimate'];

function formatBytes(value) {
  const bytes = Number(value) || 0;
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(bytes % (1024 * 1024 * 1024) ? 1 : 0)}GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(bytes % (1024 * 1024) ? 1 : 0)}MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${bytes}B`;
}

function formatDateText(value) {
  if (!value) return '';
  const text = String(value).trim();
  const match = text.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : text;
}

function calcRemainingDays(expiredAt) {
  if (!expiredAt) return null;
  const target = new Date(expiredAt).getTime();
  if (!Number.isFinite(target)) return null;
  const diff = target - Date.now();
  if (diff <= 0) return 0;
  return Math.ceil(diff / (24 * 60 * 60 * 1000));
}

function resolveFeatureTags(features) {
  if (!Array.isArray(features)) return [];
  const tags = [];
  for (const raw of features) {
    const code = String(raw || '').trim();
    if (!code) continue;
    const mapped = FEATURE_LABELS[code];
    if (mapped) {
      if (!tags.includes(mapped)) tags.push(mapped);
    } else if (/[\u4e00-\u9fa5]/.test(code) && !tags.includes(code)) {
      tags.push(code);
    }
  }
  return tags;
}

function clampPercent(value) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function buildUsageItem(label, used, limit, formatter) {
  const safeUsed = Number.isFinite(Number(used)) ? Number(used) : 0;
  const hasLimit = limit !== null && limit !== undefined;
  const safeLimit = hasLimit && Number(limit) >= 0 ? Number(limit) : null;
  const percent = safeLimit === null
    ? 0
    : safeLimit === 0
      ? (safeUsed > 0 ? 100 : 0)
      : clampPercent((safeUsed / safeLimit) * 100);
  let level = 'normal';
  let hint = '';

  if (safeLimit !== null && percent >= 100) {
    level = 'limit';
    hint = '已达到上限，升级后可继续新增';
  } else if (safeLimit !== null && percent >= 90) {
    level = 'warning';
    hint = '即将用完，请提前规划';
  } else if (safeLimit !== null && percent >= 70) {
    level = 'notice';
    hint = '用量已超过 70%';
  }

  return {
    label,
    used: safeUsed,
    limit: safeLimit,
    usedText: formatter ? formatter(safeUsed) : String(safeUsed),
    limitText: safeLimit === null ? '不限' : formatter ? formatter(safeLimit) : String(safeLimit),
    percent,
    level,
    hint
  };
}

function normalizeCurrentSubscription(subscription) {
  if (!subscription) return null;
  const plan = subscription.plan || {};
  const usage = subscription.usage || {};
  const features = Array.isArray(plan.features) ? plan.features : [];
  const featureTags = resolveFeatureTags(features);
  const entitlementEntries = subscription.entitlements
    ? Object.entries(subscription.entitlements)
    : [];
  const usageItems = entitlementEntries.length
    ? entitlementEntries
      .filter(([key]) => ENTITLEMENT_META[key])
      .map(([key, value]) => {
        const meta = ENTITLEMENT_META[key];
        return buildUsageItem(meta.label, value.used, value.limit, meta.format);
      })
    : [
      buildUsageItem('活跃客户', usage.customerCount, plan.maxCustomers),
      buildUsageItem('本月预约', usage.monthlyBookings, plan.maxMonthlyBookings)
    ];

  const displayUsageItems = entitlementEntries.length
    ? SOLO_CORE_ENTITLEMENTS
      .filter((key) => subscription.entitlements[key] && ENTITLEMENT_META[key])
      .map((key) => {
        const meta = ENTITLEMENT_META[key];
        const value = subscription.entitlements[key];
        return buildUsageItem(meta.label, value.used, value.limit, meta.format);
      })
    : usageItems;

  const remainingDays = calcRemainingDays(subscription.expiredAt);

  return {
    ...subscription,
    planCode: String(plan.code || 'free').trim().toLowerCase(),
    displayName: plan.name || '免费版',
    expiredAtText: formatDateText(subscription.expiredAt),
    remainingDays,
    isExpiringSoon: remainingDays !== null && remainingDays <= 7,
    pendingEffectiveText: formatDateText(subscription.pendingChange && subscription.pendingChange.effectiveAt),
    featureTags,
    featureText: featureTags.length ? featureTags.join(' · ') : '基础经营功能',
    usageItems,
    displayUsageItems
  };
}

function normalizePlans(plans, currentPlanCode) {
  const list = plans && (plans.list || plans.data || plans);
  if (!Array.isArray(list)) return [];
  const currentCode = String(currentPlanCode || '').trim().toLowerCase();
  const currentIdx = PLAN_LEVEL_ORDER.indexOf(currentCode);

  return list.map((plan) => {
    const code = String(plan.code || '').trim().toLowerCase();
    const levelIdx = PLAN_LEVEL_ORDER.indexOf(code);
    const isCurrent = Boolean(currentCode && code === currentCode);
    const isRecommended = Boolean(currentIdx >= 0 && levelIdx === currentIdx + 1);
    const isDowngrade = Boolean(currentIdx >= 0 && levelIdx >= 0 && levelIdx < currentIdx);
    const originalPrice = Number(plan.originalPrice != null ? plan.originalPrice : (plan.price || 0));
    const effectivePrice = Number(
      plan.effectivePrice != null
        ? plan.effectivePrice
        : (plan.discountActive && plan.discountPrice != null ? plan.discountPrice : originalPrice)
    );
    const hasDiscount = Boolean(plan.discountActive && plan.discountPrice != null && effectivePrice < originalPrice);
    const billingCycle = String(plan.billingCycle || '').toLowerCase();
    const cycle = billingCycle === 'free'
      ? '长期'
      : billingCycle === 'permanent'
        ? '永久'
        : billingCycle === 'yearly'
          ? '年'
          : billingCycle === 'quarterly'
            ? '季'
            : '月';
    const cycleLabel = billingCycle === 'free' || effectivePrice <= 0
      ? '永久免费'
      : billingCycle === 'permanent'
        ? '永久有效'
        : billingCycle === 'yearly'
          ? '/年'
          : billingCycle === 'quarterly'
            ? '/季'
            : '/月';
    const upgradePreview = plan.upgradePreview || null;
    const deductionAmount = Number((upgradePreview && upgradePreview.deductionAmount) || 0);
    const payableAmount = upgradePreview && upgradePreview.payableAmount != null
      ? Number(upgradePreview.payableAmount)
      : effectivePrice;
    const hasDeduction = Boolean(upgradePreview && upgradePreview.isUpgrade && deductionAmount > 0);
    const metrics = [
      { label: '活跃客户', value: plan.maxCustomers == null ? '不限' : `${plan.maxCustomers} 位` },
      { label: '本月预约', value: plan.maxMonthlyBookings == null ? '不限' : `${plan.maxMonthlyBookings} 单` },
      { label: '作品上限', value: plan.maxWorks == null ? '不限' : `${plan.maxWorks} 款` },
      { label: '存储空间', value: plan.maxStorageBytes == null ? '不限' : formatBytes(plan.maxStorageBytes) }
    ];
    const featureTags = resolveFeatureTags(plan.features);

    const isFree = effectivePrice <= 0;
    const isRenewableCurrent = Boolean(isCurrent && !isFree && cycle !== '永久');
    const priceUnitSuffix = cycle === '永久' ? ' 永久' : `/${cycle}`;
    let ctaLabel = '免费使用';
    if (isRenewableCurrent) {
      ctaLabel = `立即续费 · ¥${effectivePrice}`;
    } else if (isCurrent) {
      ctaLabel = '当前使用中';
    } else if (hasDeduction) {
      ctaLabel = payableAmount <= 0
        ? '余期全额抵扣 · 免费升级'
        : `抵扣后实付 ¥${payableAmount} · 立即升级`;
    } else if (effectivePrice > 0) {
      ctaLabel = isRecommended
        ? `推荐升级 · ¥${effectivePrice}${priceUnitSuffix}`
        : `立即开通 · ¥${effectivePrice}${priceUnitSuffix}`;
    } else if (isDowngrade) {
      ctaLabel = '咨询切换';
    }

    return {
      ...plan,
      code: code || 'free',
      cycle,
      priceText: effectivePrice <= 0 ? '0' : String(effectivePrice),
      originalPriceText: String(originalPrice),
      hasDiscount,
      hasDeduction,
      deductionAmount,
      deductionText: deductionAmount.toFixed(2),
      payableAmount,
      payableText: payableAmount <= 0 ? '0' : String(payableAmount),
      remainingDays: (upgradePreview && upgradePreview.remainingDays) || 0,
      cycleLabel,
      isFree,
      isCurrent,
      isRecommended,
      isDowngrade,
      canPay: (!isCurrent || isRenewableCurrent) && (effectivePrice > 0 || hasDeduction),
      ctaLabel,
      metrics,
      featureTags,
      quotaText: [
        plan.maxCustomers == null ? '客户不限' : `${plan.maxCustomers} 名活跃客户`,
        plan.maxMonthlyBookings == null ? '预约不限' : `${plan.maxMonthlyBookings} 次预约/月`,
        plan.maxWorks == null ? '作品不限' : `${plan.maxWorks} 个作品`
      ].join(' · ')
    };
  });
}

function buildPlanTabs(normalizedPlans) {
  const list = Array.isArray(normalizedPlans) ? normalizedPlans : [];
  if (!list.length) return [];
  const groups = [];
  const groupMap = {};

  for (const plan of list) {
    const rawKey = String(plan.templateCode || plan.code || 'free').trim().toLowerCase();
    const key = rawKey.replace(/_(monthly|quarterly|yearly|permanent|m|q|y|p)$/i, '') || rawKey;
    if (!groupMap[key]) {
      const group = {
        key,
        label: plan.name || key,
        isCurrent: false,
        isRecommended: false,
        plans: []
      };
      groupMap[key] = group;
      groups.push(group);
    }
    const target = groupMap[key];
    target.plans.push(plan);
    if (plan.isCurrent) target.isCurrent = true;
    if (plan.isRecommended) target.isRecommended = true;
  }

  return groups;
}

module.exports = {
  buildPlanTabs,
  buildUsageItem,
  formatBytes,
  normalizeCurrentSubscription,
  normalizePlans
};
