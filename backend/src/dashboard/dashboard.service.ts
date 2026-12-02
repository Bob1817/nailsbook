import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { computeTechnicianOnboardingProgress } from '../technicians/onboarding-progress';

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  async getOverview() {
    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const sevenDaysLater = new Date(now);
    sevenDaysLater.setDate(sevenDaysLater.getDate() + 7);

    const [
      totalTechnicians,
      activeTechnicians,
      totalCustomers,
      totalOrders,
      pendingOrders,
      pendingHome,
      pendingShop,
      completedOrders,
      totalRevenue,
      totalSubscriptions,
      expiringIn7Days,
      recentOrders,
      recentRevenues,
      pendingApplications,
      pendingWorks,
      pendingDeletions,
      pendingReports,
      pendingFeedbacks,
      newTechniciansLast30Days,
      newCustomersLast30Days,
      ordersLast30Days,
      revenueLast30Days,
      subPaymentTotal,
      subPaymentLast30Days,
    ] = await Promise.all([
      this.prisma.technician.count({ where: { isDemo: false, status: { not: 'deleted' } } }),
      this.prisma.technician.count({ where: { isDemo: false, status: 'active' } }),
      this.prisma.customer.count({ where: { technician: { isDemo: false } } }),
      this.prisma.order.count({ where: { technician: { isDemo: false } } }),
      this.prisma.order.count({ where: { status: 'pending_confirm', technician: { isDemo: false } } }),
      this.prisma.order.count({ where: { status: 'pending_home', technician: { isDemo: false } } }),
      this.prisma.order.count({ where: { status: 'pending_shop', technician: { isDemo: false } } }),
      this.prisma.order.count({ where: { status: 'completed', technician: { isDemo: false } } }),
      this.prisma.revenue.aggregate({ where: { technician: { isDemo: false } }, _sum: { amount: true } }),
      this.prisma.technicianSubscription.count(),
      this.prisma.technicianSubscription.count({
        where: {
          status: 'active',
          expiredAt: { gte: now, lte: sevenDaysLater },
          plan: { price: { gt: 0 } },
        },
      }),
      this.prisma.order.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          technician: { select: { id: true, name: true } },
          customer: { select: { id: true, name: true } },
        },
      }),
      this.prisma.revenue.findMany({
        take: 5,
        orderBy: { recognizedAt: 'desc' },
        include: {
          technician: { select: { id: true, name: true } },
          customer: { select: { id: true, name: true } },
        },
      }),
      this.prisma.artistApplication.count({ where: { status: 'pending' } }),
      this.prisma.nailWork.count({ where: { publicationStatus: 'pending' } }),
      this.prisma.accountDeletionRequest.count({ where: { status: 'pending' } }),
      this.prisma.nailWorkReport.count({ where: { status: 'pending' } }),
      this.prisma.feedback.count({ where: { status: 'pending' } }),
      this.prisma.technician.count({
        where: { isDemo: false, status: { not: 'deleted' }, createdAt: { gte: thirtyDaysAgo } },
      }),
      this.prisma.customer.count({
        where: { technician: { isDemo: false }, createdAt: { gte: thirtyDaysAgo } },
      }),
      this.prisma.order.count({
        where: { technician: { isDemo: false }, createdAt: { gte: thirtyDaysAgo } },
      }),
      this.prisma.revenue.aggregate({
        where: { technician: { isDemo: false }, recognizedAt: { gte: thirtyDaysAgo } },
        _sum: { amount: true },
      }),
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
    ]);

    const activePlans = await this.prisma.subscriptionPlan.findMany({
      where: { status: 'active' },
      orderBy: { price: 'asc' },
    });

    const subscriptionByPlan = await this.prisma.technicianSubscription.groupBy(
      {
        by: ['planId'],
        _count: { id: true },
        where: {
          status: 'active',
          technician: { status: { not: 'deleted' } },
        },
      },
    );

    const totalActiveSubs = subscriptionByPlan.reduce(
      (acc, curr) => acc + curr._count.id,
      0,
    );

    let paidActive = 0;
    let freeActive = 0;
    let mrr = 0;

    const subscriptionStats = activePlans.map((plan) => {
      const found = subscriptionByPlan.find((item) => item.planId === plan.id);
      const count = found?._count.id || 0;
      if (plan.price > 0) {
        paidActive += count;
        mrr += plan.price * count;
      } else {
        freeActive += count;
      }
      return {
        planId: plan.id,
        planName: plan.name,
        planCode: plan.code,
        price: plan.price,
        billingCycle: plan.billingCycle,
        count,
        percentage:
          totalActiveSubs > 0
            ? Number(((count / totalActiveSubs) * 100).toFixed(1))
            : 0,
      };
    });

    const paidConversionRate =
      totalTechnicians > 0
        ? Number(((paidActive / totalTechnicians) * 100).toFixed(1))
        : 0;

    const governancePending =
      pendingWorks + pendingDeletions + pendingReports + pendingFeedbacks;

    return {
      technicianStats: {
        total: totalTechnicians,
        active: activeTechnicians,
        newLast30Days: newTechniciansLast30Days,
      },
      customerStats: {
        total: totalCustomers,
        newLast30Days: newCustomersLast30Days,
      },
      orderStats: {
        total: totalOrders,
        last30Days: ordersLast30Days,
        pending: pendingOrders,
        pendingHome,
        pendingShop,
        completed: completedOrders,
      },
      revenueStats: {
        total: totalRevenue._sum.amount || 0,
        last30Days: revenueLast30Days._sum.amount || 0,
      },
      subscriptionRevenueStats: {
        total: Number(((subPaymentTotal._sum.amountCents || 0) / 100).toFixed(2)),
        last30Days: Number(
          ((subPaymentLast30Days._sum.amountCents || 0) / 100).toFixed(2),
        ),
        paidOrdersCount: subPaymentTotal._count.id || 0,
        paidOrdersLast30Days: subPaymentLast30Days._count.id || 0,
      },
      subscriptionStats: {
        total: totalSubscriptions,
        active: totalActiveSubs,
        paidActive,
        freeActive,
        paidConversionRate,
        expiringIn7Days,
        mrr: Number(mrr.toFixed(2)),
        byPlan: subscriptionStats,
      },
      approvalStats: {
        pendingApplications,
        pendingWorks,
        pendingDeletions,
        pendingReports,
        pendingFeedbacks,
        totalPending: governancePending,
      },
      recentOrders,
      recentRevenues,
    };
  }

  async getBusinessStats(startDate?: string, endDate?: string) {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const queryStartDate = startDate ? new Date(startDate) : thirtyDaysAgo;
    const queryEndDate = endDate ? new Date(endDate) : new Date();

    const formatDateStr = (date: Date) => {
      const d = new Date(date);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    // 1. 美甲师入驻趋势
    const technicians = await this.prisma.technician.findMany({
      where: {
        isDemo: false,
        status: { not: 'deleted' },
        createdAt: { gte: queryStartDate, lte: queryEndDate },
      },
      select: { createdAt: true },
      orderBy: { createdAt: 'asc' },
    });

    const techDateMap = new Map<string, number>();
    for (const t of technicians) {
      if (!t.createdAt) continue;
      const dateKey = formatDateStr(t.createdAt);
      techDateMap.set(dateKey, (techDateMap.get(dateKey) || 0) + 1);
    }

    const dailyTechnicians = Array.from(techDateMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // 2. 订阅及订阅收入趋势
    const subscriptionOrders = await this.prisma.paymentOrder.findMany({
      where: {
        paymentType: 'subscription',
        status: 'paid',
        paidAt: { gte: queryStartDate, lte: queryEndDate },
      },
      select: { amountCents: true, paidAt: true },
      orderBy: { paidAt: 'asc' },
    });

    const subRevMap = new Map<string, { totalAmount: number; count: number }>();
    for (const order of subscriptionOrders) {
      if (!order.paidAt) continue;
      const dateKey = formatDateStr(order.paidAt);
      const current = subRevMap.get(dateKey) || { totalAmount: 0, count: 0 };
      current.totalAmount += (order.amountCents || 0) / 100;
      current.count += 1;
      subRevMap.set(dateKey, current);
    }

    const dailySubscriptionRevenue = Array.from(subRevMap.entries())
      .map(([date, val]) => ({
        date,
        totalAmount: Number(val.totalAmount.toFixed(2)),
        count: val.count,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // 3. 预约履约确认收入
    const revenues = await this.prisma.revenue.findMany({
      where: {
        status: 'confirmed',
        technician: { isDemo: false },
        recognizedAt: { gte: queryStartDate, lte: queryEndDate },
      },
      select: { amount: true, recognizedAt: true },
      orderBy: { recognizedAt: 'asc' },
    });

    const revDateMap = new Map<string, { totalAmount: number; count: number }>();
    for (const r of revenues) {
      if (!r.recognizedAt) continue;
      const dateKey = formatDateStr(r.recognizedAt);
      const current = revDateMap.get(dateKey) || { totalAmount: 0, count: 0 };
      current.totalAmount += Number(r.amount || 0);
      current.count += 1;
      revDateMap.set(dateKey, current);
    }

    const dailyRevenue = Array.from(revDateMap.entries())
      .map(([date, val]) => ({
        date,
        totalAmount: Number(val.totalAmount.toFixed(2)),
        count: val.count,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const topTechnicians = await this.prisma.revenue.groupBy({
      by: ['technicianId'],
      where: {
        status: 'confirmed',
        technician: { isDemo: false },
        recognizedAt: { gte: queryStartDate, lte: queryEndDate },
      },
      _sum: { amount: true },
      _count: { id: true },
      orderBy: { _sum: { amount: 'desc' } },
      take: 10,
    });

    const technicianIds = topTechnicians.map((t) => t.technicianId);
    const topTechs = await this.prisma.technician.findMany({
      where: { id: { in: technicianIds } },
      select: { id: true, name: true, phone: true },
    });

    const topTechniciansWithInfo = topTechnicians.map((t) => {
      const tech = topTechs.find((tr) => tr.id === t.technicianId);
      return {
        technicianId: t.technicianId,
        technicianName: tech?.name || 'Unknown',
        totalRevenue: t._sum.amount || 0,
        orderCount: t._count.id,
      };
    });

    return {
      dailyTechnicians,
      dailySubscriptionRevenue,
      dailyRevenue,
      topTechnicians: topTechniciansWithInfo,
    };
  }

  private normalizeFunnelChannel(raw?: string | null): string {
    const v = String(raw || '').trim().toLowerCase();
    if (!v || v === 'direct') return 'direct';
    if (v.includes('douyin') || v.includes('dy') || v.includes('tiktok')) return 'douyin';
    if (v.includes('xhs') || v.includes('xiaohongshu') || v.includes('red')) return 'xiaohongshu';
    if (v.includes('wechat') || v.includes('wx') || v.includes('weixin') || v.includes('mp')) return 'wechat';
    if (v.includes('baidu') || v.includes('google') || v.includes('bing') || v.includes('search') || v.includes('seo')) return 'search';
    return 'other';
  }

  async recordFunnelEvent(dto: {
    visitorId: string;
    eventType: 'home_view' | 'register_view' | 'guest_enter' | 'register_submit';
    platform?: 'website' | 'wxapp';
    sourceChannel?: string;
    pagePath?: string;
    technicianId?: number;
  }) {
    const visitorId = String(dto.visitorId || '').trim().slice(0, 120);
    if (!visitorId) return { ok: false };
    const platform = dto.platform === 'wxapp' ? 'wxapp' : 'website';
    const sourceChannel = this.normalizeFunnelChannel(dto.sourceChannel);
    const today = new Date().toISOString().slice(0, 10);
    const dedupeKey = `${today}:${platform}:${dto.eventType}:${visitorId}`;

    await this.prisma.platformFunnelEvent.upsert({
      where: { dedupeKey },
      create: {
        visitorId,
        eventType: dto.eventType,
        platform,
        sourceChannel,
        pagePath: dto.pagePath?.slice(0, 200) || null,
        technicianId: dto.technicianId ?? null,
        dedupeKey,
      },
      update: {
        pagePath: dto.pagePath?.slice(0, 200) || undefined,
        technicianId: dto.technicianId ?? undefined,
      },
    });
    return { ok: true };
  }

  async getConversionFunnel(params?: {
    startDate?: string;
    endDate?: string;
    platform?: string;
    sourceChannel?: string;
  }) {
    const now = new Date();
    const defaultStart = new Date(now);
    defaultStart.setDate(defaultStart.getDate() - 30);

    const queryStartDate = params?.startDate ? new Date(params.startDate) : defaultStart;
    const queryEndDate = params?.endDate ? new Date(params.endDate) : now;
    if (params?.endDate && params.endDate.length === 10) {
      queryEndDate.setHours(23, 59, 59, 999);
    }

    const eventWhere: any = {
      createdAt: { gte: queryStartDate, lte: queryEndDate },
    };
    if (params?.platform && ['website', 'wxapp'].includes(params.platform)) {
      eventWhere.platform = params.platform;
    }
    if (params?.sourceChannel && params.sourceChannel !== 'all') {
      eventWhere.sourceChannel = this.normalizeFunnelChannel(params.sourceChannel);
    }

    const [events, technicians] = await Promise.all([
      this.prisma.platformFunnelEvent.findMany({
        where: eventWhere,
        select: {
          visitorId: true,
          eventType: true,
          sourceChannel: true,
          platform: true,
        },
      }),
      this.prisma.technician.findMany({
        where: {
          isDemo: false,
          status: { not: 'deleted' },
          createdAt: { gte: queryStartDate, lte: queryEndDate },
        },
        include: {
          brandProfile: {
            select: { publicationStatus: true, publishedAt: true },
          },
          _count: {
            select: {
              customers: true,
              orders: true,
              nailWorks: true,
              services: true,
              bookingQuotes: true,
              marketingMaterials: true,
              dataExportAudits: true,
            },
          },
        },
      }),
    ]);

    const l1Set = new Set<string>();
    const l2Set = new Set<string>();
    const l3Set = new Set<string>();

    const channelMap = new Map<
      string,
      { l1: Set<string>; l2: Set<string>; l3: Set<string> }
    >();

    for (const ev of events) {
      const ch = this.normalizeFunnelChannel(ev.sourceChannel);
      if (!channelMap.has(ch)) {
        channelMap.set(ch, { l1: new Set(), l2: new Set(), l3: new Set() });
      }
      const bucket = channelMap.get(ch)!;
      if (ev.eventType === 'home_view') {
        l1Set.add(ev.visitorId);
        bucket.l1.add(ev.visitorId);
      } else if (ev.eventType === 'register_view' || ev.eventType === 'guest_enter') {
        l2Set.add(ev.visitorId);
        bucket.l2.add(ev.visitorId);
      } else if (ev.eventType === 'register_submit') {
        l3Set.add(ev.visitorId);
        bucket.l3.add(ev.visitorId);
      }
    }

    const l4Count = technicians.length;
    let l5Count = 0;
    let l6Count = 0;
    let l7Count = 0;
    let l8Count = 0;

    const blockerCounts = new Map<string, { label: string; count: number }>();

    for (const tech of technicians) {
      const prog = computeTechnicianOnboardingProgress(tech);
      const stepMap = new Map(prog.steps.map((s) => [s.key, s.completed]));

      if (prog.isCompleted) {
        const prev = blockerCounts.get('completed') || { label: '已全部跑通 (6/6)', count: 0 };
        prev.count += 1;
        blockerCounts.set('completed', prev);
      } else if (prog.currentBlockerKey && prog.currentBlockerLabel) {
        const prev = blockerCounts.get(prog.currentBlockerKey) || {
          label: prog.currentBlockerLabel,
          count: 0,
        };
        prev.count += 1;
        blockerCounts.set(prog.currentBlockerKey, prev);
      }

      if (stepMap.get('first_login')) l5Count += 1;
      if (stepMap.get('service_form') && stepMap.get('works_uploaded')) l6Count += 1;
      const hasPublishedOrShared =
        Boolean(stepMap.get('homepage_published')) ||
        (tech._count?.marketingMaterials ?? 0) > 0 ||
        (tech._count?.dataExportAudits ?? 0) > 0;
      if (hasPublishedOrShared) l7Count += 1;
      if (stepMap.get('first_business')) l8Count += 1;
    }

    const rawStages: Array<{
      code: string;
      key: string;
      label: string;
      count: number;
      description: string;
      source: 'event' | 'database';
      drilldownBlocker?: string;
    }> = [
      {
        code: 'L1',
        key: 'home_view',
        label: '主页 / 官网访问',
        count: l1Set.size,
        description: '官网首页或小程序入口独立访客 UV',
        source: 'event',
      },
      {
        code: 'L2',
        key: 'register_or_guest',
        label: '进入注册 / 体验页',
        count: l2Set.size,
        description: '点击注册页或进入小程序体验态 UV',
        source: 'event',
      },
      {
        code: 'L3',
        key: 'register_submit',
        label: '发起注册提交',
        count: l3Set.size,
        description: '填写表单并点击提交注册 UV',
        source: 'event',
      },
      {
        code: 'L4',
        key: 'registered',
        label: '注册成功',
        count: l4Count,
        description: '真实入库的新注册独立美甲师账号',
        source: 'database',
      },
      {
        code: 'L5',
        key: 'first_login',
        label: '首次登录工作台',
        count: l5Count,
        description: '真正登录进入过工作台的美甲师',
        source: 'database',
        drilldownBlocker: 'first_login',
      },
      {
        code: 'L6',
        key: 'basic_configured',
        label: '完成基础配置',
        count: l6Count,
        description: '已配接单方式且上传至少 1 个代表作',
        source: 'database',
        drilldownBlocker: 'service_form',
      },
      {
        code: 'L7',
        key: 'homepage_or_shared',
        label: '公开主页 / 首次分享',
        count: l7Count,
        description: '已公开个人主页或导出过宣传海报',
        source: 'database',
        drilldownBlocker: 'homepage_published',
      },
      {
        code: 'L8',
        key: 'real_usage',
        label: '真实业务使用',
        count: l8Count,
        description: '已产生至少 1 个客户、快捷报价或预约单',
        source: 'database',
        drilldownBlocker: 'first_business',
      },
    ];

    const baseCount = rawStages[0].count > 0 ? rawStages[0].count : l4Count;
    const stages = rawStages.map((stage, idx) => {
      const prevCount = idx === 0 ? stage.count : rawStages[idx - 1].count;
      const stepRate =
        idx === 0
          ? stage.count > 0
            ? 100
            : 0
          : prevCount > 0
            ? Number(Math.min(100, (stage.count / prevCount) * 100).toFixed(1))
            : null;
      const overallRate =
        baseCount > 0
          ? Number(Math.min(100, (stage.count / baseCount) * 100).toFixed(1))
          : 0;
      return {
        ...stage,
        stepRate,
        overallRate,
      };
    });

    let biggestDropoff: {
      fromCode: string;
      fromLabel: string;
      toCode: string;
      toLabel: string;
      fromCount: number;
      toCount: number;
      conversionRate: number;
      dropoffRate: number;
      drilldownBlocker?: string;
    } | null = null;

    for (let i = 1; i < stages.length; i++) {
      const prev = stages[i - 1];
      const curr = stages[i];
      if (prev.count <= 0) continue;
      const conv = Number(Math.min(100, (curr.count / prev.count) * 100).toFixed(1));
      const drop = Number((100 - conv).toFixed(1));
      if (!biggestDropoff || drop > biggestDropoff.dropoffRate) {
        biggestDropoff = {
          fromCode: prev.code,
          fromLabel: prev.label,
          toCode: curr.code,
          toLabel: curr.label,
          fromCount: prev.count,
          toCount: curr.count,
          conversionRate: conv,
          dropoffRate: drop,
          drilldownBlocker: curr.drilldownBlocker,
        };
      }
    }

    const channelLabels: Record<string, string> = {
      douyin: '抖音',
      xiaohongshu: '小红书',
      wechat: '微信 / 公众号',
      search: '搜索引擎',
      direct: '直接访问',
      other: '其他渠道',
    };

    const channelBreakdown = Array.from(channelMap.entries())
      .map(([channel, sets]) => {
        const homeViews = sets.l1.size;
        const registerOrGuest = sets.l2.size;
        const registerSubmits = sets.l3.size;
        const intentRate =
          homeViews > 0
            ? Number(Math.min(100, (registerOrGuest / homeViews) * 100).toFixed(1))
            : 0;
        const submitRate =
          registerOrGuest > 0
            ? Number(Math.min(100, (registerSubmits / registerOrGuest) * 100).toFixed(1))
            : 0;
        return {
          channel,
          channelLabel: channelLabels[channel] || channel,
          homeViews,
          registerOrGuest,
          registerSubmits,
          intentRate,
          submitRate,
        };
      })
      .sort((a, b) => b.homeViews - a.homeViews);

    const blockerDistribution = Array.from(blockerCounts.entries()).map(
      ([blockerKey, info]) => ({
        blockerKey,
        label: info.label,
        count: info.count,
      }),
    );

    return {
      range: {
        startDate: queryStartDate.toISOString().slice(0, 10),
        endDate: queryEndDate.toISOString().slice(0, 10),
      },
      stages,
      biggestDropoff,
      channelBreakdown,
      blockerDistribution,
    };
  }
}
