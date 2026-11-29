import { Injectable } from '@nestjs/common';
import { PostgresRepository } from './postgres.repository';

@Injectable()
export class DashboardRepository {
  constructor(private readonly postgres: PostgresRepository) {}

  async load(input: {
    range: string;
    rangeSeconds: number;
    bucketSeconds: number;
    probeMaxAgeSeconds: number;
    metricMaxAgeSeconds: number;
    hostId: number | null;
  }) {
    const [
      hosts,
      services,
      incidents,
      activeIncidents,
      activeCriticalIncidents,
      recentActivity,
      metrics,
    ] = await Promise.all([
      this.postgres.query(`
        SELECT h.id, h.name, h.hostname, h.ip_address, h.environment,
               h.is_active, latest.cpu_percent, latest.memory_percent,
               latest.disk_percent, latest.availability_status,
               latest.sampled_at AS last_metric_at,
               CASE
                 WHEN latest.sampled_at IS NULL THEN 'UNKNOWN'
                 WHEN latest.sampled_at < NOW() - ($1::integer * INTERVAL '1 second')
                   THEN 'STALE'
                 WHEN latest.availability_status = 'UP' THEN 'AVAILABLE'
                 WHEN latest.availability_status = 'DOWN' THEN 'UNAVAILABLE'
                 ELSE 'UNKNOWN'
               END AS host_status
        FROM hosts h
        LEFT JOIN LATERAL (
          SELECT ms.cpu_percent, ms.memory_percent, ms.disk_percent,
                 ms.availability_status, ms.sampled_at
          FROM metric_samples ms
          WHERE ms.host_id = h.id
          ORDER BY ms.sampled_at DESC, ms.id DESC
          LIMIT 1
        ) latest ON TRUE
        ORDER BY h.name, h.id
      `, [input.metricMaxAgeSeconds]),
      this.postgres.query(`
        SELECT s.id, s.host_id, s.name, s.service_type, s.target,
               s.is_active, h.name AS host_name, h.environment,
               latest.status AS last_probe_result,
               latest.response_time_ms, latest.checked_at AS last_probe_at,
               CASE
                 WHEN latest.checked_at IS NULL THEN 'UNKNOWN'
                 WHEN latest.checked_at < NOW() -
                   (GREATEST(s.check_interval_seconds * 3, $1::integer) * INTERVAL '1 second')
                   THEN 'STALE'
                 WHEN latest.status = 'UP' THEN 'AVAILABLE'
                 ELSE 'UNAVAILABLE'
               END AS availability_status
        FROM services s
        JOIN hosts h ON h.id = s.host_id
        LEFT JOIN LATERAL (
          SELECT pr.status, pr.response_time_ms, pr.checked_at
          FROM probe_results pr
          WHERE pr.service_id = s.id
          ORDER BY pr.checked_at DESC, pr.id DESC
          LIMIT 1
        ) latest ON TRUE
        ORDER BY s.name, s.id
      `, [input.probeMaxAgeSeconds]),
      this.postgres.query(`
        SELECT i.id, i.title, i.severity, i.status, i.opened_at,
               i.last_seen_at, s.name AS service_name, h.name AS host_name
        FROM incidents i
        LEFT JOIN services s ON s.id = i.service_id
        LEFT JOIN hosts h ON h.id = i.host_id
        WHERE i.opened_at >= NOW() - ($1::integer * INTERVAL '1 second')
        ORDER BY i.opened_at DESC, i.id DESC
        LIMIT 100
      `, [input.rangeSeconds]),
      this.postgres.query(`
        SELECT COUNT(*)::integer AS count
        FROM incidents
        WHERE status IN ('OPEN', 'ACKNOWLEDGED')
      `),
      this.postgres.query(`
        SELECT COUNT(*)::integer AS count
        FROM incidents
        WHERE severity = 'CRITICAL' AND status IN ('OPEN', 'ACKNOWLEDGED')
      `),
      this.postgres.query(`
        SELECT ae.id, ae.event_type, ae.message, ae.created_at,
               ae.actor_user_id, u.username AS actor_username,
               i.id AS incident_id, i.title AS incident_title,
               i.severity, i.status
        FROM alert_events ae
        JOIN incidents i ON i.id = ae.incident_id
        LEFT JOIN users u ON u.id = ae.actor_user_id
        ORDER BY ae.created_at DESC, ae.id DESC
        LIMIT 8
      `),
      this.postgres.query(`
        SELECT to_timestamp(
                 FLOOR(EXTRACT(EPOCH FROM ms.sampled_at) / $2::double precision)
                 * $2::double precision
               ) AS bucket,
               AVG(ms.cpu_percent)::numeric(5, 2) AS cpu_percent,
               AVG(ms.memory_percent)::numeric(5, 2) AS memory_percent,
               AVG(ms.disk_percent)::numeric(5, 2) AS disk_percent,
               COUNT(*)::integer AS sample_count
        FROM metric_samples ms
        WHERE ms.sampled_at >= NOW() - ($1::integer * INTERVAL '1 second')
          AND ($3::bigint IS NULL OR ms.host_id = $3)
        GROUP BY bucket
        ORDER BY bucket
      `, [input.rangeSeconds, input.bucketSeconds, input.hostId]),
    ]);

    return {
      range: input.range,
      probeMaxAgeSeconds: input.probeMaxAgeSeconds,
      hosts: hosts.rows,
      services: services.rows,
      incidents: incidents.rows,
      recentActivity: recentActivity.rows,
      activeIncidentCount: activeIncidents.rows[0].count,
      activeCriticalIncidentCount: activeCriticalIncidents.rows[0].count,
      metrics: metrics.rows,
    };
  }
}
