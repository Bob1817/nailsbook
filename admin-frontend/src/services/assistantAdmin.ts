import api from './api';

export interface AssistantChangelogEntry {
  version: string;
  date: string;
  tag?: string;
  changes: string[];
}

export interface AssistantFaqEntry {
  q: string;
  a: string;
}

export interface AssistantAdminConfigData {
  basicPrice: string;
  basicOriginalPrice: string;
  basicPromoNote: string;
  proPrice: string;
  proOriginalPrice: string;
  proPromoNote: string;
  promoBannerNote: string;
  xianyuUrl: string;
  cozeUrl: string;
  xianyuAccount: string;
  officialWechatQrUrl: string;
  trialShareQrUrl: string;
  trialShareUrl: string;
  basicShareQrUrl: string;
  basicShareUrl: string;
  proShareQrUrl: string;
  proShareUrl: string;
  changelog: AssistantChangelogEntry[] | null;
  faqs: AssistantFaqEntry[] | null;
  updatedAt?: string | null;
}

export interface AssistantChangeLogItem {
  id: number;
  adminUserId?: number | null;
  adminName?: string | null;
  fieldKey: string;
  fieldLabel: string;
  oldValue?: string | null;
  newValue?: string | null;
  createdAt: string;
}

export type DeliveryLinkStatus = 'active' | 'expired' | 'exhausted' | 'revoked';

export interface AssistantDeliveryLinkItem {
  id: number;
  token: string;
  tier: 'basic' | 'pro';
  orderNote?: string | null;
  maxOpens: number;
  openCount: number;
  expiresAt: string;
  revokedAt?: string | null;
  lastOpenedAt?: string | null;
  createdByAdminId?: number | null;
  createdByAdminName?: string | null;
  createdAt: string;
  status: DeliveryLinkStatus;
  path: string;
}

export const assistantAdminApi = {
  getConfig: async (): Promise<AssistantAdminConfigData> => {
    const res = await api.get('/assistant/config');
    return res.data;
  },
  updateConfig: async (
    payload: Partial<AssistantAdminConfigData>,
  ): Promise<{ config: AssistantAdminConfigData; changedFieldsCount: number }> => {
    const res = await api.put('/assistant/config', payload);
    return res.data;
  },
  listChangeLogs: async (limit = 100): Promise<AssistantChangeLogItem[]> => {
    const res = await api.get('/assistant/change-logs', { params: { limit } });
    return Array.isArray(res.data) ? res.data : [];
  },
  listDeliveryLinks: async (limit = 100): Promise<AssistantDeliveryLinkItem[]> => {
    const res = await api.get('/assistant/delivery-links', { params: { limit } });
    return Array.isArray(res.data) ? res.data : [];
  },
  createDeliveryLink: async (payload: {
    tier: 'basic' | 'pro';
    orderNote?: string;
    expiresInHours?: number;
    maxOpens?: number;
  }): Promise<AssistantDeliveryLinkItem> => {
    const res = await api.post('/assistant/delivery-links', payload);
    return res.data;
  },
  revokeDeliveryLink: async (id: number): Promise<AssistantDeliveryLinkItem> => {
    const res = await api.post(`/assistant/delivery-links/${id}/revoke`);
    return res.data;
  },
  uploadImage: async (file: File): Promise<{ url: string }> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post('/upload/image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 30000,
    });
    return res.data;
  },
};
