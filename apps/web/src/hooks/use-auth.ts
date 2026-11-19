'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/store/auth-store';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import type { AuthResponse, User } from '@examforge/shared-types';

export function useCurrentUser() {
  const token = useAuthStore((s) => s.accessToken);
  return useQuery<User>({
    queryKey: ['me'],
    queryFn: async () => {
      const { data } = await apiClient.get<{ success: boolean; data: User }>('/auth/me');
      return data.data;
    },
    enabled: !!token,
  });
}

export function useLogin() {
  const { setAuth } = useAuthStore();
  const router = useRouter();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { email: string; password: string }) => {
      const { data } = await apiClient.post<{ success: boolean; data: AuthResponse }>('/auth/login', payload);
      return data.data;
    },
    onSuccess: (data) => {
      setAuth(data.user as User, data.tokens.accessToken, data.tokens.refreshToken);
      void qc.invalidateQueries({ queryKey: ['me'] });
      toast.success('Welcome back!');
      router.push('/dashboard');
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Login failed';
      toast.error(msg);
    },
  });
}

export function useRegister() {
  const { setAuth } = useAuthStore();
  const router = useRouter();
  return useMutation({
    mutationFn: async (payload: { name: string; orgName: string; email: string; password: string }) => {
      const { data } = await apiClient.post<{ success: boolean; data: AuthResponse }>('/auth/register', payload);
      return data.data;
    },
    onSuccess: (data) => {
      setAuth(data.user as User, data.tokens.accessToken, data.tokens.refreshToken);
      toast.success('Account created!');
      router.push('/dashboard');
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Registration failed';
      toast.error(msg);
    },
  });
}

export function useLogout() {
  const { logout } = useAuthStore();
  const router = useRouter();
  const qc = useQueryClient();
  return () => {
    logout();
    qc.clear();
    router.push('/login');
  };
}
