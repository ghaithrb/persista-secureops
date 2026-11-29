export type UserRole = 'ADMIN' | 'READ_ONLY';

export interface AuthUser {
  id: string;
  username: string;
  role: UserRole;
}

export interface AuthResponse {
  status: string;
  data: { user: AuthUser; accessToken: string };
}
