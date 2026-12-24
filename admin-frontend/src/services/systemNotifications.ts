import api from './api';

export interface SystemAnnouncementItem {
  id: number;
  title: string;
  summary?: string | null;
  content: string;
  audience: 'all' | 'client' | 'technician';
  deliveryMode: 'message' | 'popup';
  showOfficialContact: boolean;
  developerWechat?: string | null;
  developerQrCodeUrl?: string | null;
  groupName?: string | null;
  groupDesc?: string | null;
  groupQrCodeUrl?: string | null;
  status: 'draft' | 'published' | 'revoked';
  publishedAt?: string | null;
  dispatchedCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SaveSystemAnnouncementPayload {
  title: string;
  summary?: string;
  content: string;
  audience: 'all' | 'client' | 'technician';
  deliveryMode: 'message' | 'popup';
  showOfficialContact: boolean;
  developerWechat?: string;
  developerQrCodeUrl?: string;
  groupName?: string;
  groupDesc?: string;
  groupQrCodeUrl?: string;
  publishNow?: boolean;
}

export interface OfficialContactConfigData {
  id?: number;
  title: string;
  subtitle: string;
  officialAccountName: string;
  officialAccountId: string;
  officialAccountDesc: string;
  officialAccountQrUrl: string;
  developerLabel: string;
  developerWechat: string;
  developerDesc: string;
  developerQrUrl: string;
  groupName: string;
  groupDesc: string;
  groupQrUrl: string;
  serviceHours: string;
  updatedAt?: string | null;
}

export const systemNotificationsApi = {
  list: async (): Promise<SystemAnnouncementItem[]> => {
    const res = await api.get('/system-notifications');
    return Array.isArray(res.data) ? res.data : [];
  },
  create: async (payload: SaveSystemAnnouncementPayload): Promise<SystemAnnouncementItem> => {
    const res = await api.post('/system-notifications', payload);
    return res.data;
  },
  update: async (id: number, payload: SaveSystemAnnouncementPayload): Promise<SystemAnnouncementItem> => {
    const res = await api.put(`/system-notifications/${id}`, payload);
    return res.data;
  },
  publish: async (id: number): Promise<SystemAnnouncementItem> => {
    const res = await api.post(`/system-notifications/${id}/publish`);
    return res.data;
  },
  revoke: async (id: number): Promise<SystemAnnouncementItem> => {
    const res = await api.post(`/system-notifications/${id}/revoke`);
    return res.data;
  },
  remove: async (id: number): Promise<void> => {
    await api.delete(`/system-notifications/${id}`);
  },
  getOfficialContact: async (): Promise<OfficialContactConfigData> => {
    const res = await api.get('/official-contact');
    return res.data;
  },
  updateOfficialContact: async (payload: Partial<OfficialContactConfigData>): Promise<OfficialContactConfigData> => {
    const res = await api.put('/official-contact', payload);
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
