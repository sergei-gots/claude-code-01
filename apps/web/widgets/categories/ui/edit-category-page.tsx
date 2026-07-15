'use client';

import { useEffect, useState } from 'react';

import { useRequireAuth } from '@/entities/session';
import { getCategoryById, type Category } from '@/entities/category';
import { CategoryForm } from '@/features/categories';
import { ApiError } from '@/shared/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';

export function EditCategoryPage({ categoryId }: { categoryId: string }) {
  const { token, handleUnauthorized } = useRequireAuth();
  const [category, setCategory] = useState<Category | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await getCategoryById(token!, categoryId);
        if (cancelled) return;
        setCategory(data);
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
  }, [token, categoryId, handleUnauthorized]);

  if (loading || !token) {
    return <p className="p-10 text-sm text-muted-foreground">Loading…</p>;
  }

  if (error) {
    return <p className="p-10 text-sm text-destructive">{error}</p>;
  }

  if (!category) {
    return null;
  }

  return (
    <main className="flex flex-1 flex-col gap-6">
      <h1 className="text-2xl font-semibold">Edit Category</h1>
      <Card>
        <CardHeader>
          <CardTitle>{category.name}</CardTitle>
        </CardHeader>
        <CardContent>
          <CategoryForm token={token} category={category} />
        </CardContent>
      </Card>
    </main>
  );
}
