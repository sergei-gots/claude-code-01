'use client';

import { useRequireAuth } from '@/entities/session';
import { CreateTransactionForm } from '@/features/transactions';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';

export function NewTransactionPage() {
  const { token } = useRequireAuth();

  if (!token) {
    return <p className="p-10 text-sm text-muted-foreground">Loading…</p>;
  }

  return (
    <main className="flex flex-1 flex-col gap-6">
      <h1 className="text-2xl font-semibold">Add Transaction</h1>
      <Card>
        <CardHeader>
          <CardTitle>New transaction</CardTitle>
        </CardHeader>
        <CardContent>
          <CreateTransactionForm token={token} />
        </CardContent>
      </Card>
    </main>
  );
}
