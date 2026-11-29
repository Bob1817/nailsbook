import api from './api';

export interface FeatureFlag {
  id: number;
  featureCode: string;
  featureName: string;
  enabled: boolean;
  enabledPlans: string | null;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DemoStatus {
  enabled: boolean;
  seedVersion: string;
  scheduleCron: string;
  recentLogs: Array<{
    id: number;
    seedVersion: string;
    trigger: string;
    status: string;
    affectedTech: number;
    message?: string;
    createdAt: string;
  }>;
}

export const featureFlagService = {
  getAll: () => api.get<FeatureFlag[]>('/feature-flags').then(r => r.data),
  getById: (id: number) => api.get<FeatureFlag>(`/feature-flags/${id}`).then(r => r.data),
  update: (id: number, data: Partial<Pick<FeatureFlag, 'enabled' | 'enabledPlans' | 'description'>>) =>
    api.patch<FeatureFlag>(`/feature-flags/${id}`, data).then(r => r.data),
  toggle: (id: number) => api.patch<FeatureFlag>(`/feature-flags/${id}/toggle`).then(r => r.data),
  getDemoStatus: () => api.get<DemoStatus>('/admin/demo/status').then(r => r.data),
  toggleDemo: (enabled: boolean) => api.post<{ enabled: boolean }>('/admin/demo/toggle', { enabled }).then(r => r.data),
  resetDemo: (includeShowcase = false) => api.post('/admin/demo/reset', { includeShowcase }).then(r => r.data),
};
