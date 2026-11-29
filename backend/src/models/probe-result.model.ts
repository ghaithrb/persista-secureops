import { QueryResultRow } from 'pg';

export interface ProbeResultModel extends QueryResultRow {
  id: string;
  service_id: string;
  status: 'UP' | 'DOWN' | 'ERROR';
  response_time_ms: number | null;
  status_code: number | null;
  error_message: string | null;
  checked_at: Date;
}
