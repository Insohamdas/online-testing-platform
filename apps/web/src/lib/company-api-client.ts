'use client';

import axios, { type AxiosError } from 'axios';
import { useCompanyAuthStore } from '@/store/company-auth-store';

export const companyApiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

companyApiClient.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = useCompanyAuthStore.getState().accessToken;
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

companyApiClient.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    if (error.response?.status === 401) {
      useCompanyAuthStore.getState().logout();
      if (typeof window !== 'undefined') window.location.href = '/company/login';
    }
    return Promise.reject(error);
  },
);
