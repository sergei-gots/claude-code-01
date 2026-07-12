import { postJson } from '@/shared/lib/api';
import type { LoginValues } from '../model/login-schema';

export type LoginResponse = {
  accessToken: string;
  user: { id: string; name: string; email: string };
};

export function login(values: LoginValues): Promise<LoginResponse> {
  return postJson<LoginResponse>('/auth/login', values);
}
