'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

import { useRequireAuth } from '@/entities/session';
import {
  getTransactions,
  getTransactionsSummary,
  TransactionList,
  type Transaction,
  type TransactionsSummary,
} from '@/entities/transaction';
import { ApiError } from '@/shared/lib/api';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Pagination } from '@/shared/ui/pagination';
import { SummaryCards } from './summary-cards';

const PAGE_SIZE = 10;

export function Dashboard() {
  const { token, handleUnauthorized } = useRequireAuth();
  const [summary, setSummary] = useState<TransactionsSummary | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;
    const now = new Date();

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [transactionsSummary, paginatedTransactions] = await Promise.all([
          getTransactionsSummary(token!, { month: now.getMonth() + 1, year: now.getFullYear() }),
          getTransactions(token!, { page, size: PAGE_SIZE }),
        ]);
        if (cancelled) return;
        setSummary(transactionsSummary);
        setTransactions(paginatedTransactions.data);
        setTotalPages(paginatedTransactions.meta.totalPages);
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
  }, [page, token, handleUnauthorized]);

  if (loading && !summary) {
    return <p className="p-10 text-sm text-muted-foreground">Loading…</p>;
  }

  if (error) {
    return <p className="p-10 text-sm text-destructive">{error}</p>;
  }

  return (
    <main className="flex flex-1 flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Expense Tracker Dashboard</h1>
        <Button nativeButton={false} render={<Link href="/transactions/new" />}>
          Add Transaction
        </Button>
      </div>

      {summary && <SummaryCards summary={summary} />}

      <Card>
        <CardHeader>
          <CardTitle>Recent transactions</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <TransactionList transactions={transactions} />
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </CardContent>
      </Card>
    </main>
  );
}
