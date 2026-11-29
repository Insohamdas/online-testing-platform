'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { getApiErrorMessage } from '@/lib/api-error';
import { toast } from 'sonner';
import type { Test, CreateTestRequest } from '@examora/shared-types';

interface PaginatedTests {
  data: Test[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function useTests(params?: { page?: number; limit?: number; search?: string }) {
  const query = new URLSearchParams();
  if (params?.page) query.set('page', String(params.page));
  if (params?.limit) query.set('limit', String(params.limit));
  if (params?.search) query.set('search', params.search);
  return useQuery<PaginatedTests>({
    queryKey: ['tests', params],
    queryFn: async () => {
      const { data } = await apiClient.get<{ success: boolean; data: PaginatedTests }>(`/tests?${query.toString()}`);
      return data.data;
    },
  });
}

export function useTest(id: string) {
  return useQuery<Test>({
    queryKey: ['tests', id],
    queryFn: async () => {
      const { data } = await apiClient.get<{ success: boolean; data: Test }>(`/tests/${id}`);
      return data.data;
    },
    enabled: !!id,
  });
}

export function useCreateTest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateTestRequest) => {
      const { data } = await apiClient.post<{ success: boolean; data: Test }>('/tests', payload);
      return data.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['tests'] });
      toast.success('Test created');
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, 'Failed to create test')),
  });
}

export function usePublishTest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.post<{ success: boolean; data: Test }>(`/tests/${id}/publish`);
      return data.data;
    },
    onSuccess: (data) => {
      void qc.invalidateQueries({ queryKey: ['tests', data.id] });
      void qc.invalidateQueries({ queryKey: ['tests'] });
      toast.success('Test published!');
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, 'Publish failed')),
  });
}

export function useDeleteTest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => apiClient.delete(`/tests/${id}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['tests'] });
      toast.success('Test deleted');
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, 'Delete failed')),
  });
}
