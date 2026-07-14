'use client';

import { useEffect, useState } from 'react';

import { useRequireAuth } from '@/entities/session';
import { getCurrentUser, type User } from '@/entities/user';
import { ApiError } from '@/shared/lib/api';
import { Card, CardContent } from '@/shared/ui/card';
import { UserProfile } from './user-profile';
import { NavMenu } from './nav-menu';

export function Sidebar() {
  const { token, handleUnauthorized } = useRequireAuth();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    async function load() {
      try {
        const currentUser = await getCurrentUser(token!);
        if (cancelled) return;
        setUser(currentUser);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          handleUnauthorized();
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [token, handleUnauthorized]);

  return (
    <aside className="flex flex-col gap-6 md:w-1/4 md:shrink-0">
      {user && <UserProfile user={user} />}
      <Card>
        <CardContent>
          <NavMenu />
        </CardContent>
      </Card>
    </aside>
  );
}
