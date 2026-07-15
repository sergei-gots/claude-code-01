'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { getCategories, type Category } from '@/entities/category';
import { createTransaction } from '@/entities/transaction';
import { ApiError } from '@/shared/lib/api';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Select } from '@/shared/ui/select';
import {
  createTransactionSchema,
  type CreateTransactionValues,
} from '../model/create-transaction-schema';

export function CreateTransactionForm({ token }: { token: string }) {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateTransactionValues>({
    resolver: zodResolver(createTransactionSchema),
    defaultValues: { type: 'EXPENSE', date: new Date().toISOString().slice(0, 10) },
  });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const data = await getCategories(token);
        if (!cancelled) setCategories(data);
      } catch {
        // handled by the empty-state hint below
      } finally {
        if (!cancelled) setCategoriesLoaded(true);
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const onSubmit = async (values: CreateTransactionValues) => {
    setFormError(null);
    try {
      await createTransaction(token, {
        ...values,
        date: new Date(values.date).toISOString(),
        description: values.description ? values.description : undefined,
      });
      router.push('/transactions');
    } catch (error) {
      setFormError(error instanceof ApiError ? error.message : 'Something went wrong. Please try again.');
    }
  };

  if (categoriesLoaded && categories.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        You need at least one category before adding a transaction.{' '}
        <Link
          href="/categories/new"
          className="font-medium text-foreground underline underline-offset-4"
        >
          Create one
        </Link>
        .
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="amount">Amount</Label>
        <Input id="amount" type="number" step="0.01" min="0.01" {...register('amount')} />
        {errors.amount && <p className="text-sm text-destructive">{errors.amount.message}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="type">Type</Label>
        <Select id="type" {...register('type')}>
          <option value="EXPENSE">Expense</option>
          <option value="INCOME">Income</option>
        </Select>
        {errors.type && <p className="text-sm text-destructive">{errors.type.message}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="date">Date</Label>
        <Input id="date" type="date" {...register('date')} />
        {errors.date && <p className="text-sm text-destructive">{errors.date.message}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="categoryId">Category</Label>
        <Select id="categoryId" defaultValue="" {...register('categoryId')}>
          <option value="" disabled>
            Select a category
          </option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </Select>
        {errors.categoryId && (
          <p className="text-sm text-destructive">{errors.categoryId.message}</p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="description">Description (optional)</Label>
        <Input id="description" type="text" {...register('description')} />
        {errors.description && (
          <p className="text-sm text-destructive">{errors.description.message}</p>
        )}
      </div>

      {formError && <p className="text-sm text-destructive">{formError}</p>}

      <div className="flex gap-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : 'Save'}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push('/transactions')}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
