'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { createCategory, updateCategory, type Category } from '@/entities/category';
import { ApiError } from '@/shared/lib/api';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { categorySchema, type CategoryValues } from '../model/category-schema';

export function CategoryForm({ token, category }: { token: string; category?: Category }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CategoryValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: category?.name ?? '',
      color: category?.color ?? '#3b82f6',
      icon: category?.icon ?? '',
    },
  });

  const onSubmit = async (values: CategoryValues) => {
    setFormError(null);
    try {
      if (category) {
        await updateCategory(token, category.id, values);
      } else {
        await createCategory(token, values);
      }
      router.push('/categories');
    } catch (error) {
      setFormError(error instanceof ApiError ? error.message : 'Something went wrong. Please try again.');
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="name">Name</Label>
        <Input id="name" type="text" {...register('name')} />
        {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="color">Color</Label>
        <input
          id="color"
          type="color"
          className="h-8 w-16 cursor-pointer rounded-lg border border-input bg-transparent p-0.5"
          {...register('color')}
        />
        {errors.color && <p className="text-sm text-destructive">{errors.color.message}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="icon">Icon</Label>
        <Input id="icon" type="text" placeholder="e.g. cart or 🛒" {...register('icon')} />
        {errors.icon && <p className="text-sm text-destructive">{errors.icon.message}</p>}
      </div>

      {formError && <p className="text-sm text-destructive">{formError}</p>}

      <div className="flex gap-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : 'Save'}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push('/categories')}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
