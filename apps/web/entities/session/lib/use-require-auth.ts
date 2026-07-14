'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { clearToken, getToken } from './token-storage';

export function useRequireAuth(): { token: string | null; handleUnauthorized: () => void } {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const stored = getToken();
    if (!stored) {
      router.replace('/login');
      return;
    }
    setToken(stored);
  }, [router]);

  const handleUnauthorized = useCallback(() => {
    clearToken();
    router.replace('/login');
  }, [router]);

  return { token, handleUnauthorized };
}
