'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface CompanyAdmin {
  id: string;
  email: string;
  name: string;
  isSuperAdmin?: boolean;
}

interface CompanyAuthState {
  admin: CompanyAdmin | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  setAuth: (admin: CompanyAdmin, accessToken: string, refreshToken: string) => void;
  logout: () => void;
}

export const useCompanyAuthStore = create<CompanyAuthState>()(
  persist(
    (set) => ({
      admin: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      setAuth: (admin, accessToken, refreshToken) =>
        set({ admin, accessToken, refreshToken, isAuthenticated: true }),
      logout: () =>
        set({ admin: null, accessToken: null, refreshToken: null, isAuthenticated: false }),
    }),
    { name: 'company-auth-storage' },
  ),
);
