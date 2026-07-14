import { getJson } from '@/shared/lib/api';
import type { User } from '../model/types';

export function getCurrentUser(token: string): Promise<User> {
  return getJson<User>('/auth/me', token);
}
