'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { companyApiClient } from '@/lib/company-api-client';
import { useCompanyAuthStore } from '@/store/company-auth-store';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

interface CompanyAdmin {
  id: string;
  email: string;
  name: string;
  isSuperAdmin?: boolean;
}

interface LoginResponse {
  admin: CompanyAdmin;
  accessToken: string;
  refreshToken: string;
}

interface Institute {
  id: string;
  name: string;
  slug: string;
  status: string;
  plan: string;
  maxTeachers: number;
  maxTests: number;
  onboardedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  _count?: { users: number; tests: number; students: number };
}

interface DashboardStats {
  totalInstitutes: number;
  activeInstitutes: number;
  totalTeachers: number;
  totalTests: number;
  totalStudents: number;
  totalAttempts: number;
  recentActivity: Array<{ date: string; count: number }>;
  institutesByPlan: Record<string, number>;
}

export function useCompanyLogin() {
  const { setAuth } = useCompanyAuthStore();
  const router = useRouter();
  return useMutation({
    mutationFn: async (payload: { email: string; password: string }) => {
      const { data } = await companyApiClient.post<{ success: boolean; data: LoginResponse }>(
        '/company/auth/login',
        payload,
      );
      return data.data;
    },
    onSuccess: (data) => {
      setAuth(data.admin, data.accessToken, data.refreshToken);
      toast.success('Welcome back!');
      router.push('/company/dashboard');
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } }).response?.data?.message ??
        'Login failed';
      toast.error(msg);
    },
  });
}

export function useCompanyLogout() {
  const { logout } = useCompanyAuthStore();
  const router = useRouter();
  const qc = useQueryClient();
  return () => {
    logout();
    qc.clear();
    router.push('/company/login');
  };
}

export function useCompanyDashboard() {
  const token = useCompanyAuthStore((s) => s.accessToken);
  return useQuery<DashboardStats>({
    queryKey: ['company', 'dashboard'],
    queryFn: async () => {
      const { data } = await companyApiClient.get<{ success: boolean; data: DashboardStats }>(
        '/company/dashboard/stats',
      );
      return data.data;
    },
    enabled: !!token,
  });
}

export function useInstitutes(params?: { page?: number; limit?: number; status?: string; search?: string | undefined }) {
  const token = useCompanyAuthStore((s) => s.accessToken);
  return useQuery<{ data: Institute[]; total: number; page: number; totalPages: number }>({
    queryKey: ['company', 'institutes', params],
    queryFn: async () => {
      const { data } = await companyApiClient.get<{
        success: boolean;
        data: { data: Institute[]; total: number; page: number; totalPages: number };
      }>('/company/institutes', { params });
      return data.data;
    },
    enabled: !!token,
  });
}

export function useCreateInstitute() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      name: string;
      adminEmail: string;
      adminName: string;
      plan?: string;
      maxTeachers?: number;
      maxTests?: number;
    }) => {
      const { data } = await companyApiClient.post<{ success: boolean; data: Institute }>(
        '/company/institutes',
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['company', 'institutes'] });
      void qc.invalidateQueries({ queryKey: ['company', 'dashboard'] });
      toast.success('Institute created!');
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } }).response?.data?.message ??
        'Failed to create institute';
      toast.error(msg);
    },
  });
}

export function useSuspendInstitute() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await companyApiClient.post(`/company/institutes/${id}/suspend`);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['company', 'institutes'] });
      toast.success('Institute suspended');
    },
    onError: () => toast.error('Failed to suspend institute'),
  });
}

export function useReactivateInstitute() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await companyApiClient.post(`/company/institutes/${id}/reactivate`);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['company', 'institutes'] });
      toast.success('Institute reactivated');
    },
    onError: () => toast.error('Failed to reactivate institute'),
  });
}
