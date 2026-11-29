import api from './api';
import type { PaginatedResponse } from './technician';

export interface Customer {
  id: number;
  technicianId: number;
  name: string;
  phone?: string;
  avatarUrl?: string;
  gender?: string;
  birthday?: string;
  address?: string;
  tags?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  account: {
    linked: boolean;
    passwordConfigured: boolean;
    managedPasswordAvailable: boolean;
    status: string | null;
  };
  technician?: {
    id: number;
    name: string;
    phone: string;
  };
}

export interface RegisteredClientAccount {
  id: number;
  nickname: string | null;
  phone: string;
  wechat: string | null;
  status: string;
  createdAt: string;
  bindings: Array<{
    id: number;
    status: string;
    bindSource: string;
    technician: {
      id: number;
      name: string;
      phone: string;
    };
  }>;
}

export const customerService = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    technicianId?: number;
    search?: string;
    tags?: string;
  }): Promise<PaginatedResponse<Customer>> => {
    const response = await api.get('/customers', { params });
    return response.data;
  },

  getAccounts: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
  }): Promise<PaginatedResponse<RegisteredClientAccount>> => {
    const response = await api.get('/customers/accounts', { params });
    return response.data;
  },

  getById: async (id: number): Promise<Customer> => {
    const response = await api.get(`/customers/${id}`);
    return response.data;
  },

  resetPassword: async (id: number): Promise<{ tempPassword: string }> => {
    const response = await api.post(`/customers/${id}/reset-password`);
    return response.data;
  },

  getManagedPassword: async (id: number): Promise<{ password: string }> => {
    const response = await api.get(`/customers/${id}/managed-password`);
    return response.data;
  },
};
