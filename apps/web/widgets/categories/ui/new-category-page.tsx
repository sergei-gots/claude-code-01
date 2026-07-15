'use client';

import { useRequireAuth } from '@/entities/session';
import { CategoryForm } from '@/features/categories';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';

export function NewCategoryPage() {
  const { token } = useRequireAuth();

  if (!token) {
    return <p className="p-10 text-sm text-muted-foreground">Loading…</p>;
  }

  return (
    <main className="flex flex-1 flex-col gap-6">
      <h1 className="text-2xl font-semibold">Add Category</h1>
      <Card>
        <CardHeader>
          <CardTitle>New category</CardTitle>
        </CardHeader>
        <CardContent>
          <CategoryForm token={token} />
        </CardContent>
      </Card>
    </main>
  );
}
