'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuthStore } from '@/store/auth-store';
import { apiClient } from '@/lib/api-client';
import type { User } from '@examora/shared-types';

function CallbackFallback() {
  return (
    <div className="flex items-center justify-center h-screen">
      <p className="text-muted-foreground animate-pulse">Signing you in…</p>
    </div>
  );
}

function AuthCallbackContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { setAuth } = useAuthStore();

  useEffect(() => {
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    if (!accessToken || !refreshToken) {
      router.push('/login?error=oauth_failed');
      return;
    }

    const completeLogin = async () => {
      try {
        apiClient.defaults.headers.common.Authorization = `Bearer ${accessToken}`;
        const { data } = await apiClient.get<{ success: boolean; data: User }>('/auth/me');
        setAuth(data.data, accessToken, refreshToken);
        router.push('/dashboard');
      } catch {
        router.push('/login?error=oauth_failed');
      }
    };

    void completeLogin();
  }, [params, router, setAuth]);

  return <CallbackFallback />;
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<CallbackFallback />}>
      <AuthCallbackContent />
    </Suspense>
  );
}
