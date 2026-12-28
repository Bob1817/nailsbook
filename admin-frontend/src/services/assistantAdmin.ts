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
  xiaohongshuUrl: string;
  douyinUrl: string;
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

export interface AssistantSkillPackageVersionItem {
  id: number;
  version: string;
  releaseNotes: string;
  hasSourceUrl: boolean;
  hasWorkbuddyUrl: boolean;
  publishedAt: string;
}

export interface AssistantSkillPackageItem {
  id: number;
  skillCode?: string | null;
  name: string;
  version?: string;
  stage: string;
  targetAudience: string;
  price: string;
  originalPrice?: string | null;
  description: string;
  coverImageUrl?: string | null;
  deliveryQrUrl?: string | null;
  deliveryUrl?: string | null;
  workbuddyUrl?: string | null;
  installGuide?: string | null;
  xianyuUrl?: string | null;
  xiaohongshuUrl?: string | null;
  douyinUrl?: string | null;
  releaseStatus?: string | null;
  updateFreq?: string | null;
  implementedFeatures?: string[];
  pendingFeatures?: string[];
  changelog?: string[];
  versionHistories?: AssistantSkillPackageVersionItem[];
  isListed: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface AssistantSkillPackagePayload {
  skillCode?: string;
  name: string;
  version?: string;
  stage: string;
  targetAudience: string;
  price: string;
  originalPrice?: string;
  description: string;
  coverImageUrl?: string;
  deliveryQrUrl?: string;
  deliveryUrl?: string;
  workbuddyUrl?: string;
  installGuide?: string;
  xianyuUrl?: string;
  xiaohongshuUrl?: string;
  douyinUrl?: string;
  releaseStatus?: string;
  updateFreq?: string;
  implementedFeatures?: string[];
  pendingFeatures?: string[];
  changelog?: string[];
  releaseNotes?: string;
  isListed?: boolean;
  sortOrder?: number;
}

export interface RegistrySkillInput {
  order?: number;
  id: string;
  name: string;
  stage?: number;
  stage_name?: string;
  price_cny?: number | string;
  version: string;
  release_status?: string;
  freq?: string;
  implemented_features?: string[];
  pending_features?: string[];
  changelog?: string[];
  description?: string;
  target_audience?: string;
  doubao_share_url?: string;
  workbuddy_url?: string;
}

export interface RegistryImportDiffItem {
  skillCode: string;
  name: string;
  action: 'create' | 'update' | 'skip' | 'warning' | 'error';
  reason: string;
  existingId: number | null;
  oldVersion: string | null;
  newVersion: string;
  stage: string;
  price: string;
  changedFields: string[];
  releaseNotesPreview: string;
}

export interface RegistryImportPreviewResponse {
  summary: {
    total: number;
    create: number;
    update: number;
    skip: number;
    warning: number;
    error: number;
  };
  items: RegistryImportDiffItem[];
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
  sourceVersionSnapshot?: string | null;
  hasSourceUrlSnapshot?: boolean;
  skillPackage?: {
    id: number;
    name: string;
    version?: string;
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
  deliveryUrl?: string;
  autoReplyText?: string;
  regeneratedFromId?: number;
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
  previewRegistryImport: async (
    skills: RegistrySkillInput[],
  ): Promise<RegistryImportPreviewResponse> => {
    const res = await api.post('/assistant/packages/import-preview', { skills });
    return res.data;
  },
  confirmRegistryImport: async (payload: {
    skills: RegistrySkillInput[];
    selectedSkillCodes?: string[];
    allowDowngrade?: boolean;
  }): Promise<{ createdCount: number; updatedCount: number; skippedCount: number }> => {
    const res = await api.post('/assistant/packages/import-confirm', payload);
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
  regenerateDeliveryLink: async (id: number): Promise<AssistantDeliveryLinkItem> => {
    const res = await api.post(`/assistant/delivery-links/${id}/regenerate`);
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

  // 微信支付订单与原路退款
  listOrders: async (params?: {
    status?: string;
    keyword?: string;
    limit?: number;
  }): Promise<AssistantOrdersListResponse> => {
    const res = await api.get('/assistant/orders', { params });
    return res.data;
  },
  refundOrder: async (
    id: number,
    reason?: string,
  ): Promise<{
    id: number;
    orderNo: string;
    status: string;
    refundNo: string;
    providerRefundId: string;
    refundAmountCents: number;
    refundedAt: string | null;
  }> => {
    const res = await api.post(`/assistant/orders/${id}/refund`, {
      reason: reason?.trim() || undefined,
    });
    return res.data;
  },

  // 外部平台（小红书/闲鱼/抖音）自助领取审核
  listExternalClaims: async (params?: {
    status?: string;
    keyword?: string;
    limit?: number;
  }): Promise<AssistantExternalClaimsListResponse> => {
    const res = await api.get('/assistant/claims', { params });
    return res.data;
  },
  approveExternalClaim: async (
    id: number,
  ): Promise<AssistantExternalClaimItem> => {
    const res = await api.post(`/assistant/claims/${id}/approve`);
    return res.data;
  },
  rejectExternalClaim: async (
    id: number,
    reason?: string,
  ): Promise<AssistantExternalClaimItem> => {
    const res = await api.post(`/assistant/claims/${id}/reject`, {
      reason: reason?.trim() || undefined,
    });
    return res.data;
  },

  // 未注册美甲师待发会员登记
  listPendingGiftVips: async (params?: {
    status?: string;
    keyword?: string;
    limit?: number;
  }): Promise<AssistantPendingGiftVipsListResponse> => {
    const res = await api.get('/assistant/pending-gift-vips', { params });
    return res.data;
  },
  createPendingGiftVip: async (payload: {
    phone: string;
    orderNo?: string;
    packageName?: string;
    note?: string;
  }): Promise<CreatePendingGiftVipResponse> => {
    const res = await api.post('/assistant/pending-gift-vips', payload);
    return res.data;
  },
  cancelPendingGiftVip: async (id: number): Promise<AssistantPendingGiftVipItem> => {
    const res = await api.post(`/assistant/pending-gift-vips/${id}/cancel`);
    return res.data;
  },

  // 配套物料与资料库（OSS + 在线预览 + 版本历史 + 一键重打 ZIP）
  listMaterials: async (params?: {
    stage?: number;
    keyword?: string;
    includeInactive?: boolean;
  }): Promise<AssistantMaterialsListResponse> => {
    const res = await api.get('/assistant/materials', { params });
    return res.data;
  },
  createMaterial: async (formData: FormData): Promise<AssistantMaterialItem> => {
    const res = await api.post('/assistant/materials', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    });
    return res.data;
  },
  updateMaterial: async (
    id: number,
    payload: {
      title?: string;
      stage?: number;
      layer?: string;
      contentType?: string;
      priority?: string;
      tags?: string[];
      summary?: string;
      packageCodes?: string[];
      releaseNotes?: string;
      sortOrder?: number;
      isActive?: boolean;
    },
  ): Promise<AssistantMaterialItem> => {
    const res = await api.put(`/assistant/materials/${id}`, payload);
    return res.data;
  },
  replaceMaterialFile: async (
    id: number,
    formData: FormData,
  ): Promise<AssistantMaterialItem> => {
    const res = await api.post(`/assistant/materials/${id}/replace`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    });
    return res.data;
  },
  rollbackMaterialVersion: async (
    id: number,
    versionId: number,
  ): Promise<AssistantMaterialItem> => {
    const res = await api.post(`/assistant/materials/${id}/rollback/${versionId}`);
    return res.data;
  },
  deleteMaterial: async (id: number): Promise<{ deleted: boolean; id: number }> => {
    const res = await api.delete(`/assistant/materials/${id}`);
    return res.data;
  },
  previewMaterial: async (id: number): Promise<AssistantMaterialPreviewResponse> => {
    const res = await api.get(`/assistant/materials/${id}/preview`, { timeout: 30000 });
    return res.data;
  },
  rebuildMaterialZips: async (): Promise<{
    rebuiltCount: number;
    bundleVersion: string;
    results: Array<{
      packageId: number;
      skillCode: string;
      name: string;
      fileCount: number;
      sizeBytes: number;
      bundleVersion: string;
    }>;
  }> => {
    const res = await api.post('/assistant/materials/rebuild-zips', {}, { timeout: 120000 });
    return res.data;
  },
};

export interface AssistantMaterialVersionItem {
  id: number;
  version: string;
  fileName: string;
  sizeBytes: number;
  releaseNotes: string;
  uploadedByName: string;
  createdAt: string;
}

export interface AssistantMaterialItem {
  id: number;
  code: string;
  title: string;
  stage: number;
  stageLabel?: string;
  layer?: 'industry' | 'practice' | 'selection' | string;
  layerLabel?: string;
  contentType?: string;
  contentTypeLabel?: string;
  priority?: 'P0' | 'P1' | 'P2' | string;
  tags?: string[];
  summary?: string;
  category: 'pdf' | 'xlsx' | 'image' | 'html' | 'text' | 'zip' | string;
  packageCodes: string[];
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageProvider: string;
  version: string;
  releaseNotes: string;
  sortOrder: number;
  isActive: boolean;
  downloadUrl?: string;
  inlineUrl?: string;
  updatedAt: string;
  createdAt: string;
  versions: AssistantMaterialVersionItem[];
}

export interface AssistantMaterialPackageBundleInfo {
  id: number;
  skillCode: string | null;
  name: string;
  version: string;
  bundleZipVersion: string;
  bundleZipSizeBytes: number;
  bundleZipUpdatedAt: string | null;
  bundleZipUrl: string;
}

export interface AssistantMaterialsListResponse {
  summary: {
    totalCount: number;
    activeCount: number;
    totalSizeBytes: number;
  };
  packages: AssistantMaterialPackageBundleInfo[];
  items: AssistantMaterialItem[];
}

export interface AssistantMaterialPreviewSheet {
  name: string;
  totalRows: number;
  truncated: boolean;
  rows: string[][];
}

export interface AssistantMaterialPreviewResponse {
  id: number;
  code: string;
  title: string;
  version: string;
  fileName: string;
  category?: string;
  mimeType: string;
  sizeBytes: number;
  releaseNotes: string;
  mode: 'pdf' | 'image' | 'html' | 'text' | 'xlsx' | 'unsupported';
  inlineUrl: string;
  downloadUrl: string;
  text?: string;
  html?: string;
  sheets?: AssistantMaterialPreviewSheet[];
}

export interface AssistantPendingGiftVipItem {
  id: number;
  phone: string;
  source: 'admin_manual' | 'external_claim' | 'wechat_order' | 'delivery_page' | string;
  orderNo: string;
  packageName: string;
  deliveryLinkId?: number | null;
  externalClaimId?: number | null;
  note: string;
  status: 'pending' | 'fulfilled' | 'cancelled';
  fulfilledTechnicianId?: number | null;
  fulfilledPlanName: string;
  fulfilledExpiredAt: string | null;
  fulfilledAt: string | null;
  createdByAdminName: string;
  createdAt: string;
}

export interface AssistantPendingGiftVipsListResponse {
  pendingCount: number;
  items: AssistantPendingGiftVipItem[];
}

export interface CreatePendingGiftVipResponse {
  status: 'activated' | 'already_claimed' | 'not_registered' | 'link_already_used' | 'plan_unavailable';
  message: string;
  maskedPhone?: string;
  planName?: string;
  planCode?: string;
  expiredAt?: string | null;
  pendingQueued?: boolean;
  pendingRecordId?: number;
}

export interface AssistantExternalClaimItem {
  id: number;
  platform: 'xiaohongshu' | 'xianyu' | 'douyin' | 'other' | string;
  platformLabel: string;
  externalOrderNo: string;
  phone: string;
  packageId: number;
  packageName: string;
  buyerNote: string;
  status: 'pending' | 'approved' | 'rejected';
  rejectReason: string;
  deliveryLinkId?: number | null;
  deliveryUrl: string;
  vipStatus: string;
  vipMessage: string;
  reviewedByAdminName: string;
  reviewedAt: string | null;
  createdAt: string;
}

export interface AssistantExternalClaimsListResponse {
  pendingCount: number;
  items: AssistantExternalClaimItem[];
}

export interface AssistantOrdersSummary {
  paidCount: number;
  paidRevenueCents: number;
  pendingRefundCount: number;
  refundedCount: number;
}

export interface AssistantOrderItem {
  id: number;
  orderNo: string;
  packageId: number;
  packageName: string;
  packageVersion: string;
  stage: string;
  phone: string;
  amountCents: number;
  amount: number;
  channel: string;
  tradeType: string;
  status: 'pending' | 'paid' | 'refund_pending' | 'refunded' | 'closed' | 'failed' | string;
  providerTradeNo?: string | null;
  reissueCount: number;
  smsSentAt?: string | null;
  smsError?: string | null;
  paidAt?: string | null;
  refundNo?: string | null;
  providerRefundId?: string | null;
  refundAmountCents?: number | null;
  refundReason?: string | null;
  refundRequestedAt?: string | null;
  refundedAt?: string | null;
  refundedByAdminName?: string | null;
  createdAt: string;
  deliveryLink?: {
    id: number;
    token: string;
    deliveryUrl: string;
    status: DeliveryLinkStatus;
    openCount: number;
    maxOpens: number;
    expiresAt: string;
  } | null;
}

export interface AssistantOrdersListResponse {
  summary: AssistantOrdersSummary;
  items: AssistantOrderItem[];
}
