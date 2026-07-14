import { patchJson } from '@/shared/lib/api';
import type { ChangePasswordValues } from '../model/change-password-schema';

export type ChangePasswordResponse = { success: boolean };

export function changePassword(
  token: string,
  values: ChangePasswordValues,
): Promise<ChangePasswordResponse> {
  return patchJson<ChangePasswordResponse>('/users/me/password', values, token);
}
