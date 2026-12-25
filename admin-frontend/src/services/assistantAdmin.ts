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

export interface AssistantSkillPackageItem {
  id: number;
  name: string;
  stage: string;
  targetAudience: string;
  price: string;
  originalPrice?: string | null;
  description: string;
  coverImageUrl?: string | null;
  deliveryQrUrl?: string | null;
  deliveryUrl?: string | null;
  installGuide?: string | null;
  xianyuUrl?: string | null;
  isListed: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface AssistantSkillPackagePayload {
  name: string;
  stage: string;
  targetAudience: string;
  price: string;
  originalPrice?: string;
  description: string;
  coverImageUrl?: string;
  deliveryQrUrl?: string;
  deliveryUrl?: string;
  installGuide?: string;
  xianyuUrl?: string;
  isListed?: boolean;
  sortOrder?: number;
}

export interface AssistantAutoReplyTemplateItem {
  id: number;
  title: string;
  scene: string;
  triggerKeywords?: string | null;
  content: string;
  packageId?: number | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface AssistantAutoReplyTemplatePayload {
  title: string;
  scene: string;
  triggerKeywords?: string;
  content: string;
  packageId?: number | null;
  isActive?: boolean;
  sortOrder?: number;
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
  tier: 'basic' | 'pro' | 'package';
  packageId?: number | null;
  packageName?: string | null;
  skillPackage?: {
    id: number;
    name: string;
    stage: string;
    price: string;
    isListed: boolean;
  } | null;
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

  // 技能包 CRUD
  listPackages: async (): Promise<AssistantSkillPackageItem[]> => {
    const res = await api.get('/assistant/packages');
    return Array.isArray(res.data) ? res.data : [];
  },
  createPackage: async (
    payload: AssistantSkillPackagePayload,
  ): Promise<AssistantSkillPackageItem> => {
    const res = await api.post('/assistant/packages', payload);
    return res.data;
  },
  updatePackage: async (
    id: number,
    payload: Partial<AssistantSkillPackagePayload>,
  ): Promise<AssistantSkillPackageItem> => {
    const res = await api.put(`/assistant/packages/${id}`, payload);
    return res.data;
  },
  togglePackageListing: async (
    id: number,
    isListed: boolean,
  ): Promise<AssistantSkillPackageItem> => {
    const res = await api.patch(`/assistant/packages/${id}/listing`, { isListed });
    return res.data;
  },
  deletePackage: async (id: number): Promise<{ deleted: boolean; id: number }> => {
    const res = await api.delete(`/assistant/packages/${id}`);
    return res.data;
  },

  // 自动回复模板 CRUD
  listReplyTemplates: async (): Promise<AssistantAutoReplyTemplateItem[]> => {
    const res = await api.get('/assistant/reply-templates');
    return Array.isArray(res.data) ? res.data : [];
  },
  createReplyTemplate: async (
    payload: AssistantAutoReplyTemplatePayload,
  ): Promise<AssistantAutoReplyTemplateItem> => {
    const res = await api.post('/assistant/reply-templates', payload);
    return res.data;
  },
  updateReplyTemplate: async (
    id: number,
    payload: Partial<AssistantAutoReplyTemplatePayload>,
  ): Promise<AssistantAutoReplyTemplateItem> => {
    const res = await api.put(`/assistant/reply-templates/${id}`, payload);
    return res.data;
  },
  deleteReplyTemplate: async (
    id: number,
  ): Promise<{ deleted: boolean; id: number }> => {
    const res = await api.delete(`/assistant/reply-templates/${id}`);
    return res.data;
  },

  // 修改记录 & 交付链接
  listChangeLogs: async (limit = 100): Promise<AssistantChangeLogItem[]> => {
    const res = await api.get('/assistant/change-logs', { params: { limit } });
    return Array.isArray(res.data) ? res.data : [];
  },
  listDeliveryLinks: async (limit = 100): Promise<AssistantDeliveryLinkItem[]> => {
    const res = await api.get('/assistant/delivery-links', { params: { limit } });
    return Array.isArray(res.data) ? res.data : [];
  },
  createDeliveryLink: async (payload: {
    packageId?: number;
    tier?: 'basic' | 'pro' | 'package';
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
