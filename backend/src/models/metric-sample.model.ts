import { QueryResultRow } from 'pg';

export interface MetricSampleModel extends QueryResultRow {
  id: string;
  host_id: string;
  cpu_percent: number | string;
  memory_percent: number | string;
  disk_percent: number | string;
  disk_details: Array<Record<string, unknown>>;
  availability_status: 'UP' | 'DOWN' | 'UNKNOWN';
  sampled_at: Date;
  host_name?: string;
}
