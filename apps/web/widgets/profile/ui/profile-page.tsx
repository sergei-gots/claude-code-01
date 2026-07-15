'use client';

import { useEffect, useState } from 'react';

import { useRequireAuth } from '@/entities/session';
import { getCurrentUser, type User } from '@/entities/user';
import { UpdateProfileForm, ChangePasswordForm } from '@/features/profile';
import { ApiError } from '@/shared/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';

export function ProfilePage() {
  const { token, handleUnauthorized } = useRequireAuth();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const currentUser = await getCurrentUser(token!);
        if (cancelled) return;
        setUser(currentUser);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          handleUnauthorized();
          return;
        }
        setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [token, handleUnauthorized]);

  if (loading && !user) {
    return <p className="p-10 text-sm text-muted-foreground">Loading…</p>;
  }

  if (error) {
    return <p className="p-10 text-sm text-destructive">{error}</p>;
  }

  return (
    <main className="flex flex-1 flex-col gap-6">
      <h1 className="text-2xl font-semibold">Profile</h1>

      {user && token && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Account details</CardTitle>
            </CardHeader>
            <CardContent>
              <UpdateProfileForm token={token} user={user} onUpdated={setUser} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Change password</CardTitle>
            </CardHeader>
            <CardContent>
              <ChangePasswordForm token={token} />
            </CardContent>
          </Card>
        </>
      )}
    </main>
  );
}
