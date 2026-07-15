import { patchJson } from '@/shared/lib/api';
import type { User } from '@/entities/user';
import type { UpdateProfileValues } from '../model/update-profile-schema';

export function updateProfile(token: string, values: UpdateProfileValues): Promise<User> {
  return patchJson<User>('/users/me', values, token);
}
