import React, { useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import { authService } from '../services/auth';
import type { Technician, ServiceTypeSettings } from './authTypes';
import { AuthContext } from './authStoreContext';

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [technician, setTechnician] = useState<Technician | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function initializeAuth() {
      // 支持官网注册完成后通过 URL hash (#auth_token=...) 无感自动登录后台
      if (typeof window !== 'undefined' && window.location.hash.startsWith('#auth_token=')) {
        const rawHashToken = decodeURIComponent(
          window.location.hash.slice('#auth_token='.length).split('&')[0] || '',
        ).trim();
        if (rawHashToken) {
          localStorage.setItem('technician_token', rawHashToken);
          localStorage.removeItem('technician_info');
        }
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
      }

      const storedToken = localStorage.getItem('technician_token');
      const storedTechnician = localStorage.getItem('technician_info');
      let parsedTechnician: Technician | null = null;

      if (!storedToken) {
        if (!cancelled) {
          setLoading(false);
        }
        return;
      }

      setToken(storedToken);

      if (storedTechnician) {
        try {
          parsedTechnician = JSON.parse(storedTechnician) as Technician;
          if (!cancelled) {
            setTechnician(parsedTechnician);
          }
        } catch {
          localStorage.removeItem('technician_info');
        }
      }

      try {
        const currentTechnician = await authService.getCurrentTechnician();
        const mergedTechnician =
          parsedTechnician
            ? {
                ...currentTechnician,
                status: parsedTechnician.status || currentTechnician.status,
              }
            : currentTechnician;
        if (!cancelled) {
          setTechnician(mergedTechnician);
        }
        localStorage.setItem('technician_info', JSON.stringify(mergedTechnician));
      } catch {
        localStorage.removeItem('technician_token');
        localStorage.removeItem('technician_info');
        if (!cancelled) {
          setToken(null);
          setTechnician(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void initializeAuth();

    return () => {
      cancelled = true;
    };
  }, []);

  const login = async (phone: string, passwordOrCode: string) => {
    const response = await authService.login({ phone, password: passwordOrCode });

    localStorage.setItem('technician_token', response.access_token);
    localStorage.setItem('technician_info', JSON.stringify(response.technician));

    setToken(response.access_token);
    setTechnician(response.technician as unknown as Technician);

    return { mustChangePassword: response.mustChangePassword };
  };

  const loginWithToken = (accessToken: string, technicianData: Technician) => {
    localStorage.setItem('technician_token', accessToken);
    localStorage.setItem('technician_info', JSON.stringify(technicianData));
    setToken(accessToken);
    setTechnician(technicianData);
  };

  const register = async (params: {
    inviteKey?: string;
    name: string;
    phone: string;
    password: string;
  }) => {
    const response = await authService.register(params);
    localStorage.setItem('technician_token', response.access_token);
    localStorage.setItem('technician_info', JSON.stringify(response.technician));
    setToken(response.access_token);
    setTechnician(response.technician as unknown as Technician);
  };

  const setPassword = async (newPassword: string) => {
    const response = await authService.setPassword(newPassword);

    localStorage.setItem('technician_token', response.access_token);
    localStorage.setItem('technician_info', JSON.stringify(response.technician));

    setToken(response.access_token);
    setTechnician(response.technician as unknown as Technician);
  };

  const setInitialPassword = async (phone: string, newPassword: string) => {
    const response = await authService.setInitialPassword(phone, newPassword);

    localStorage.setItem('technician_token', response.access_token);
    localStorage.setItem('technician_info', JSON.stringify(response.technician));

    setToken(response.access_token);
    setTechnician(response.technician as unknown as Technician);
  };

  const updateTechnicianStatus = async (status: string) => {
    const nextTechnician = await authService.updateStatus(status as 'active' | 'inactive', technician);
    const mergedTechnician = technician
      ? {
          ...technician,
          ...nextTechnician,
        }
      : nextTechnician;
    setTechnician(mergedTechnician);
    localStorage.setItem('technician_info', JSON.stringify(mergedTechnician));
  };

  const updateServiceType = async (settings: ServiceTypeSettings) => {
    const updatedTechnician = await authService.updateServiceType(settings);
    const mergedTechnician = technician
      ? {
          ...technician,
          ...updatedTechnician,
        }
      : updatedTechnician;
    setTechnician(mergedTechnician);
    localStorage.setItem('technician_info', JSON.stringify(mergedTechnician));
  };

  const updateTechnicianProfile = async (profile: Partial<Technician>) => {
    const updatedTechnician = await authService.updateProfile(profile);
    const mergedTechnician = technician
      ? {
          ...technician,
          ...updatedTechnician,
        }
      : updatedTechnician;
    setTechnician(mergedTechnician);
    localStorage.setItem('technician_info', JSON.stringify(mergedTechnician));
  };

  const logout = () => {
    authService.logout();
    localStorage.removeItem('technician_info');
    setToken(null);
    setTechnician(null);
  };

  return (
    <AuthContext.Provider value={{ technician, token, loading, login, loginWithToken, register, setPassword, setInitialPassword, updateTechnicianStatus, updateServiceType, updateTechnicianProfile, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
