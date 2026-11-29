export type UserRole = 'ADMIN' | 'READ_ONLY';

export interface AuthenticatedUser {
  id: string;
  username: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface User extends AuthenticatedUser {}
  }
}
