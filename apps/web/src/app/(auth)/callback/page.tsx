'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuthStore } from '@/store/auth-store';
import { apiClient } from '@/lib/api-client';
import type { User } from '@examforge/shared-types';

export default function AuthCallbackPage() {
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
    // Fetch user with the new token
    apiClient.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
    apiClient.get<{ success: boolean; data: User }>('/auth/me')
      .then(({ data }) => {
        setAuth(data.data, accessToken, refreshToken);
        router.push('/dashboard');
      })
      .catch(() => router.push('/login?error=oauth_failed'));
  }, [params, router, setAuth]);

  return (
    <div className="flex items-center justify-center h-screen">
      <p className="text-muted-foreground animate-pulse">Signing you in…</p>
    </div>
  );
}
