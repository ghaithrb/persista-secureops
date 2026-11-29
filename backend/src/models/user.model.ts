import { QueryResultRow } from 'pg';
import { UserRole } from './authentication.model';

export interface UserModel extends QueryResultRow {
  id: string;
  username: string;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
}
