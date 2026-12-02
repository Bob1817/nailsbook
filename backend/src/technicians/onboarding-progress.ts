import { serviceFormIssues } from './service-forms';

export interface TechnicianOnboardingStep {
  key:
    | 'first_login'
    | 'basic_profile'
    | 'service_form'
    | 'works_uploaded'
    | 'homepage_published'
    | 'first_business';
  label: string;
  completed: boolean;
  detail: string;
}

export interface TechnicianOnboardingProgress {
  completedCount: number;
  totalCount: number;
  percent: number;
  isCompleted: boolean;
  currentBlockerKey: TechnicianOnboardingStep['key'] | null;
  currentBlockerLabel: string | null;
  steps: TechnicianOnboardingStep[];
}

export interface OnboardingProgressSource {
  lastLoginAt?: Date | string | null;
  city?: string | null;
  serviceArea?: string | null;
  socialMedia?: Record<string, unknown> | string | null;
  shopService?: boolean | null;
  shopAddresses?: string | null;
  homeService?: boolean | null;
  homeServiceSettings?: unknown;
  brandProfile?: {
    publicationStatus?: string | null;
    publishedAt?: Date | string | null;
  } | null;
  _count?: {
    customers?: number;
    orders?: number;
    nailWorks?: number;
    services?: number;
    bookingQuotes?: number;
  } | null;
}

function normalizeSocialMedia(
  raw?: Record<string, unknown> | string | null,
): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return raw;
}

export function computeTechnicianOnboardingProgress(
  source: OnboardingProgressSource,
): TechnicianOnboardingProgress {
  const social = normalizeSocialMedia(source.socialMedia);
  const wechat = String(social.wechat || '').trim();
  const hasLocation = Boolean(
    String(source.city || '').trim() || String(source.serviceArea || '').trim(),
  );

  // Step 1: 首次登录工作台
  const hasLoggedIn = Boolean(source.lastLoginAt);
  const firstLoginStep: TechnicianOnboardingStep = {
    key: 'first_login',
    label: '首次登录工作台',
    completed: hasLoggedIn,
    detail: hasLoggedIn ? '已登录工作台' : '注册后尚未登录',
  };

  // Step 2: 基础名片资料（城市/区域 + 联系微信号）
  const profileMissing: string[] = [];
  if (!hasLocation) profileMissing.push('城市/服务区域');
  if (!wechat) profileMissing.push('联系微信号');
  const basicProfileStep: TechnicianOnboardingStep = {
    key: 'basic_profile',
    label: '基础名片资料',
    completed: profileMissing.length === 0,
    detail:
      profileMissing.length === 0
        ? '已完善城市与联系微信号'
        : `缺少：${profileMissing.join('、')}`,
  };

  // Step 3: 接单方式配置（到店或上门至少一项完整开启）
  const shopEnabled = Boolean(source.shopService);
  const homeEnabled = Boolean(source.homeService);
  const shopIssues = shopEnabled ? serviceFormIssues(source, 'shop') : [];
  const homeIssues = homeEnabled ? serviceFormIssues(source, 'home') : [];
  const shopReady = shopEnabled && shopIssues.length === 0;
  const homeReady = homeEnabled && homeIssues.length === 0;
  const serviceFormCompleted = shopReady || homeReady;

  let serviceFormDetail = '未开启到店或上门接单';
  if (shopReady && homeReady) {
    serviceFormDetail = '已开启：到店 + 上门';
  } else if (shopReady) {
    serviceFormDetail = '已开启：到店美甲';
  } else if (homeReady) {
    serviceFormDetail = '已开启：上门美甲';
  } else if (shopEnabled && shopIssues.length > 0) {
    serviceFormDetail = `到店未完：${shopIssues[0]}`;
  } else if (homeEnabled && homeIssues.length > 0) {
    serviceFormDetail = `上门未完：${homeIssues[0]}`;
  }

  const serviceFormStep: TechnicianOnboardingStep = {
    key: 'service_form',
    label: '接单方式配置',
    completed: serviceFormCompleted,
    detail: serviceFormDetail,
  };

  // Step 4: 实拍代表作建档
  const worksCount = source._count?.nailWorks ?? 0;
  const worksStep: TechnicianOnboardingStep = {
    key: 'works_uploaded',
    label: '实拍代表作建档',
    completed: worksCount >= 1,
    detail:
      worksCount >= 3
        ? `已上传 ${worksCount} 个作品`
        : worksCount > 0
          ? `已上传 ${worksCount} 个作品（建议至少 3 个）`
          : '尚未上传作品',
  };

  // Step 5: 个人主页公开发布
  const pubStatus = source.brandProfile?.publicationStatus;
  const homepagePublished = pubStatus === 'published';
  const homepageStep: TechnicianOnboardingStep = {
    key: 'homepage_published',
    label: '个人主页公开',
    completed: homepagePublished,
    detail: homepagePublished
      ? '已公开发布'
      : source.brandProfile
        ? '主页仍为草稿，未公开'
        : '尚未配置个人主页',
  };

  // Step 6: 业务首单跑通（已有客户、报价或预约）
  const customersCount = source._count?.customers ?? 0;
  const ordersCount = source._count?.orders ?? 0;
  const quotesCount = source._count?.bookingQuotes ?? 0;
  const hasBusiness = customersCount > 0 || ordersCount > 0 || quotesCount > 0;
  const firstBusinessStep: TechnicianOnboardingStep = {
    key: 'first_business',
    label: '业务首单跑通',
    completed: hasBusiness,
    detail: hasBusiness
      ? `${customersCount} 客 · ${ordersCount} 单 · ${quotesCount} 报价`
      : '暂无客户、报价或预约记录',
  };

  const steps: TechnicianOnboardingStep[] = [
    firstLoginStep,
    basicProfileStep,
    serviceFormStep,
    worksStep,
    homepageStep,
    firstBusinessStep,
  ];

  const completedCount = steps.filter((s) => s.completed).length;
  const totalCount = steps.length;
  const firstIncomplete = steps.find((s) => !s.completed) || null;

  return {
    completedCount,
    totalCount,
    percent: Math.round((completedCount / totalCount) * 100),
    isCompleted: completedCount === totalCount,
    currentBlockerKey: firstIncomplete?.key ?? null,
    currentBlockerLabel: firstIncomplete?.label ?? null,
    steps,
  };
}
