export type DatabaseId = number | string;
export type MetricValue = number | string;

export interface HostRow {
  id: DatabaseId;
  name: string;
  hostname: string;
  environment: string;
  is_active: boolean;
  cpu_percent: MetricValue | null;
  memory_percent: MetricValue | null;
  disk_percent: MetricValue | null;
  availability_status: string | null;
  host_status: string;
  last_metric_at: string | null;
}

export interface ServiceRow {
  id: DatabaseId;
  name: string;
  host_name: string;
  availability_status: 'AVAILABLE' | 'UNAVAILABLE' | 'UNKNOWN' | 'STALE';
  last_probe_at: string | null;
  response_time_ms: MetricValue | null;
}

export interface IncidentRow {
  id: DatabaseId;
  title: string;
  severity: string;
  status: string;
  opened_at: string;
  host_name: string | null;
  service_name: string | null;
}

export interface ActivityRow {
  id: DatabaseId;
  event_type: string;
  message: string;
  created_at: string;
  actor_username: string | null;
  incident_title: string;
  severity: string;
}

export interface MetricPoint {
  bucket: string;
  cpu_percent: MetricValue;
  memory_percent: MetricValue;
  disk_percent: MetricValue;
}

export interface DashboardData {
  range: string;
  activeIncidentCount: number;
  activeCriticalIncidentCount: number;
  hosts: HostRow[];
  services: ServiceRow[];
  incidents: IncidentRow[];
  recentActivity: ActivityRow[];
  metrics: MetricPoint[];
}

export interface DashboardResponse {
  status: string;
  data: DashboardData;
}
