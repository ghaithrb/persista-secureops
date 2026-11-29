import { QueryResultRow } from 'pg';

export interface AlertRuleModel extends QueryResultRow {
  id: string;
  name: string;
  rule_type: 'AVAILABILITY' | 'CPU' | 'RAM' | 'DISK';
  condition_type: 'CONSECUTIVE_FAILURES' | 'GREATER_THAN';
  threshold: number;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  cooldown_seconds: number;
  is_active: boolean;
  service_id: string | null;
  host_id: string | null;
  service_name?: string;
  service_target?: string;
  host_name?: string;
  created_at: Date;
  updated_at: Date;
}
