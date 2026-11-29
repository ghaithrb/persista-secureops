import { QueryResultRow } from 'pg';

export interface ActiveProbeTargetModel extends QueryResultRow {
  id: string;
  service_type: string;
  target: string;
  port: number | null;
}
