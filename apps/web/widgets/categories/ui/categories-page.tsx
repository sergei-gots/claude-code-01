'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

import { useRequireAuth } from '@/entities/session';
import { getCategories, deleteCategory, type Category } from '@/entities/category';
import { ApiError } from '@/shared/lib/api';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';

export function CategoriesPage() {
  const { token, handleUnauthorized } = useRequireAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await getCategories(token!);
        if (cancelled) return;
        setCategories(data);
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

  const selected = categories.find((category) => category.id === selectedId) ?? null;

  const handleRemove = async () => {
    if (!selected || !token) return;
    if (!window.confirm(`Delete category "${selected.name}"?`)) return;

    setActionError(null);
    try {
      await deleteCategory(token, selected.id);
      setCategories((prev) => prev.filter((category) => category.id !== selected.id));
      setSelectedId(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setActionError(
        err instanceof ApiError ? err.message : 'Something went wrong. Please try again.',
      );
    }
  };

  if (loading) {
    return <p className="p-10 text-sm text-muted-foreground">Loading…</p>;
  }

  if (error) {
    return <p className="p-10 text-sm text-destructive">{error}</p>;
  }

  return (
    <main className="flex flex-1 flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Categories</h1>
        <Button nativeButton={false} render={<Link href="/categories/new" />}>
          Add Category
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your categories</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {categories.length === 0 ? (
            <p className="text-sm text-muted-foreground">No categories yet.</p>
          ) : (
            <ul className="flex flex-col divide-y">
              {categories.map((category) => (
                <li key={category.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(category.id)}
                    className={
                      'flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-muted ' +
                      (category.id === selectedId ? 'bg-muted' : '')
                    }
                  >
                    <span
                      className="size-3 shrink-0 rounded-full"
                      style={{ backgroundColor: category.color }}
                    />
                    <span className="flex-1 text-sm font-medium">{category.name}</span>
                    <span className="text-xs text-muted-foreground">{category.icon}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {category.color}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {actionError && <p className="text-sm text-destructive">{actionError}</p>}

          <div className="flex gap-2 pt-2">
            {selected ? (
              <Button
                variant="outline"
                nativeButton={false}
                render={<Link href={`/categories/${selected.id}/edit`} />}
              >
                Edit selected
              </Button>
            ) : (
              <Button variant="outline" disabled>
                Edit selected
              </Button>
            )}
            <Button variant="destructive" disabled={!selected} onClick={handleRemove}>
              Remove selected
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
