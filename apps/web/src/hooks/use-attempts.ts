'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { toast } from 'sonner';
import type { Attempt } from '@examforge/shared-types';

interface QuestionItem {
  id: string; type: string; content: unknown; marks: number;
  order: number; sectionId: string; mediaUrl: string | null; questionText: string;
}

interface StartAttemptResponse {
  attempt: Attempt; questions: QuestionItem[]; remainingSeconds: number;
}

export function useStartAttempt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (testId: string) => {
      const { data } = await apiClient.post<{ success: boolean; data: StartAttemptResponse }>('/attempts/start', { testId });
      return data.data;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['attempts'] }),
    onError: () => toast.error('Failed to start attempt'),
  });
}

export function useAttempt(id: string) {
  return useQuery<Attempt>({
    queryKey: ['attempts', id],
    queryFn: async () => {
      const { data } = await apiClient.get<{ success: boolean; data: Attempt }>(`/attempts/${id}`);
      return data.data;
    },
    enabled: !!id,
  });
}

export function useSaveAnswer() {
  return useMutation({
    mutationFn: async (payload: {
      attemptId: string;
      questionId: string;
      answer: unknown;
      timeTaken?: number;
    }) => {
      const { attemptId, ...body } = payload;
      await apiClient.post(`/attempts/${attemptId}/answer`, body);
    },
  });
}

export function useSubmitAttempt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (attemptId: string) => {
      const { data } = await apiClient.post<{ success: boolean; data: Attempt }>(`/attempts/${attemptId}/submit`);
      return data.data;
    },
    onSuccess: (data) => {
      void qc.invalidateQueries({ queryKey: ['attempts', data.id] });
      toast.success('Test submitted!');
    },
    onError: () => toast.error('Submit failed'),
  });
}
