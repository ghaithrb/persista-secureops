import { QueryResultRow } from 'pg';
import { UserRole } from './authentication.model';

export interface AuditLogModel extends QueryResultRow {
  id: string;
  actor_user_id: string | null;
  actor_username: string | null;
  actor_role: UserRole | null;
  action: string;
  resource: string;
  resource_id: string | null;
  request_path: string;
  created_at: Date;
}

export interface AuditRecord {
  actorId: string | null;
  username: string | null;
  role: UserRole | null;
  action: string;
  resource: string;
  resourceId: string | null;
  path: string;
}
