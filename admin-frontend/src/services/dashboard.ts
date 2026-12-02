import api from './api';

export interface DashboardOverview {
  technicianStats: {
    total: number;
    active: number;
    newLast30Days: number;
  };
  customerStats: {
    total: number;
    newLast30Days: number;
  };
  orderStats: {
    total: number;
    last30Days?: number;
    pending: number;
    pendingHome: number;
    pendingShop: number;
    completed: number;
  };
  revenueStats: {
    total: number;
    last30Days: number;
  };
  subscriptionRevenueStats?: {
    total: number;
    last30Days: number;
    paidOrdersCount: number;
    paidOrdersLast30Days: number;
  };
  subscriptionStats: {
    total: number;
    active: number;
    paidActive?: number;
    freeActive?: number;
    paidConversionRate?: number;
    expiringIn7Days?: number;
    mrr?: number;
    byPlan: Array<{
      planId: number;
      planName: string;
      planCode: string;
      price?: number;
      billingCycle?: string;
      count: number;
      percentage?: number;
    }>;
  };
  approvalStats?: {
    pendingApplications: number;
    pendingWorks: number;
    pendingDeletions: number;
    pendingReports: number;
    pendingFeedbacks: number;
    totalPending: number;
  };
  recentOrders: Array<{
    id: number;
    orderNo: string;
    startTime: string;
    status: string;
    technician?: { id: number; name: string };
    customer?: { id: number; name: string };
  }>;
  recentRevenues: Array<{
    id: number;
    revenueNo: string;
    amount: number;
    recognizedAt: string;
    technician?: { id: number; name: string };
    customer?: { id: number; name: string };
  }>;
}

export interface BusinessStats {
  dailyTechnicians?: Array<{
    date: string;
    count: number;
  }>;
  dailySubscriptionRevenue?: Array<{
    date: string;
    totalAmount: number;
    count: number;
  }>;
  dailyRevenue: Array<{
    date: string;
    totalAmount: number;
    count: number;
  }>;
  topTechnicians: Array<{
    technicianId: number;
    technicianName: string;
    totalRevenue: number;
    orderCount: number;
  }>;
}

export interface FunnelStage {
  code: string;
  key: string;
  label: string;
  count: number;
  description: string;
  source: 'event' | 'database';
  stepRate: number | null;
  overallRate: number;
  drilldownBlocker?: string;
}

export interface FunnelBiggestDropoff {
  fromCode: string;
  fromLabel: string;
  toCode: string;
  toLabel: string;
  fromCount: number;
  toCount: number;
  conversionRate: number;
  dropoffRate: number;
  drilldownBlocker?: string;
}

export interface FunnelChannelItem {
  channel: string;
  channelLabel: string;
  homeViews: number;
  registerOrGuest: number;
  registerSubmits: number;
  intentRate: number;
  submitRate: number;
}

export interface ConversionFunnelData {
  range: {
    startDate: string;
    endDate: string;
  };
  stages: FunnelStage[];
  biggestDropoff: FunnelBiggestDropoff | null;
  channelBreakdown: FunnelChannelItem[];
  blockerDistribution: Array<{
    blockerKey: string;
    label: string;
    count: number;
  }>;
}

export const dashboardService = {
  getOverview: async (): Promise<DashboardOverview> => {
    const response = await api.get('/dashboard/overview');
    return response.data;
  },

  getBusinessStats: async (params?: {
    startDate?: string;
    endDate?: string;
  }): Promise<BusinessStats> => {
    const response = await api.get('/dashboard/business-stats', { params });
    return response.data;
  },

  getConversionFunnel: async (params?: {
    startDate?: string;
    endDate?: string;
    platform?: string;
    sourceChannel?: string;
  }): Promise<ConversionFunnelData> => {
    const response = await api.get('/dashboard/funnel', { params });
    return response.data;
  },
};
