import { QueryResultRow } from 'pg';

export interface IncidentModel extends QueryResultRow {
  id: string;
  rule_id: string | null;
  service_id: string | null;
  host_id: string | null;
  title: string;
  description: string | null;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  occurrence_count: number;
  opened_at: Date;
  last_seen_at: Date;
  acknowledged_at: Date | null;
  resolved_at: Date | null;
  service_name?: string | null;
  service_target?: string | null;
  host_name?: string | null;
  rule_name?: string | null;
}
