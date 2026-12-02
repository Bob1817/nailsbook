import api from './api';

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

export interface Technician {
  id: number;
  name: string;
  phone: string;
  avatarUrl?: string;
  city?: string;
  serviceArea?: string;
  socialMedia?: Record<string, string>;
  status: string;
  invitationCode?: string;
  invitedAt?: string;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
  passwordConfigured: boolean;
  managedPasswordAvailable: boolean;
  subscription?: {
    id: number;
    planId: number;
    status: string;
    startedAt: string;
    expiredAt?: string;
    plan?: {
      id: number;
      name: string;
      code: string;
      price: number;
    };
  };
  _count?: {
    customers: number;
    orders: number;
    nailWorks: number;
    services?: number;
    bookingQuotes?: number;
  };
  onboardingProgress?: TechnicianOnboardingProgress;
}

export const ONBOARDING_BLOCKER_OPTIONS = [
  { value: 'first_login', label: '卡在：首次登录工作台', shortLabel: '未登录' },
  { value: 'basic_profile', label: '卡在：基础名片资料', shortLabel: '缺资料' },
  { value: 'service_form', label: '卡在：接单方式配置', shortLabel: '缺接单方式' },
  { value: 'works_uploaded', label: '卡在：实拍代表作建档', shortLabel: '缺作品' },
  { value: 'homepage_published', label: '卡在：个人主页公开', shortLabel: '未开主页' },
  { value: 'first_business', label: '卡在：业务首单跑通', shortLabel: '无首单' },
  { value: 'completed', label: '已全部跑通 (6/6)', shortLabel: '已跑通' },
] as const;

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export const technicianService = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
    onboardingBlocker?: string;
  }): Promise<PaginatedResponse<Technician>> => {
    const response = await api.get('/technicians', { params });
    return response.data;
  },

  getById: async (id: number): Promise<Technician> => {
    const response = await api.get(`/technicians/${id}`);
    return response.data;
  },

  create: async (data: {
    name: string;
    phone: string;
    avatarUrl?: string;
    city?: string;
    serviceArea?: string;
  }): Promise<Technician> => {
    const response = await api.post('/technicians', data);
    return response.data;
  },

  updateStatus: async (id: number, status: string): Promise<Technician> => {
    const response = await api.patch(`/technicians/${id}/status`, { status });
    return response.data;
  },

  update: async (
    id: number,
    data: Partial<{
      name: string;
      phone: string;
      avatarUrl: string;
      city: string;
      serviceArea: string;
      status: string;
    }>,
  ): Promise<Technician> => {
    const response = await api.patch(`/technicians/${id}`, data);
    return response.data;
  },

  generateInviteKey: async (
    id: number,
    note?: string,
  ): Promise<{ id: number; key: string; note: string | null; usedAt: string | null }> => {
    const response = await api.post(`/technicians/${id}/invite-key`, { note });
    return response.data;
  },

  resetPassword: async (id: number): Promise<{ tempPassword: string }> => {
    const response = await api.post(`/technicians/${id}/reset-password`);
    return response.data;
  },

  getManagedPassword: async (id: number): Promise<{ password: string }> => {
    const response = await api.get(`/technicians/${id}/managed-password`);
    return response.data;
  },

  deleteTechnician: async (id: number): Promise<void> => {
    await api.delete(`/technicians/${id}`);
  },

  disableTechnician: async (id: number): Promise<Technician> => {
    const response = await api.patch(`/technicians/${id}/disable`);
    return response.data;
  },
};
