import { QueryResultRow } from 'pg';

export interface HostModel extends QueryResultRow {
  id: string;
  name: string;
  hostname: string;
  ip_address: string | null;
  environment: string;
  description: string | null;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}
