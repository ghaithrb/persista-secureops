import { QueryResultRow } from 'pg';

export interface ServiceModel extends QueryResultRow {
  id: string;
  host_id: string;
  name: string;
  service_type: 'HTTP' | 'TCP';
  target: string;
  port: number | null;
  labels: Record<string, unknown>;
  check_interval_seconds: number;
  is_active: boolean;
  host_name?: string;
  hostname?: string;
  created_at: Date;
  updated_at: Date;
}
