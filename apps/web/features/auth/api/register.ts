import { postJson } from '@/shared/lib/api';
import type { RegisterValues } from '../model/register-schema';

export type RegisterResponse = {
  accessToken: string;
  user: { id: string; name: string; email: string };
};

export function register(values: RegisterValues): Promise<RegisterResponse> {
  const { name, email, password } = values;
  return postJson<RegisterResponse>('/auth/register', { name, email, password });
}
