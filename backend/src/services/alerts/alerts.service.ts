import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PoolClient } from 'pg';
import { PostgresRepository } from '../../repositories/postgres.repository';
import { UserRole } from '../../models/authentication.model';
import { AlertRuleModel } from '../../models/alert-rule.model';
import { IncidentModel } from '../../models/incident.model';
import { MetricSampleModel } from '../../models/metric-sample.model';
import {
  CreateAlertRuleDto,
  IncidentFilterDto,
  UpdateAlertRuleDto,
} from '../../validators/alerts.validator';

interface IncidentTarget {
  serviceId: string | null;
  hostId: string | null;
  title: string;
}

interface ProbeResult {
  status: string;
  error_message?: string | null;
}

@Injectable()
export class AlertsService {
  private readonly logger = new Logger(AlertsService.name);

  constructor(private readonly database: PostgresRepository) {}

  async listRules() {
    const result = await this.database.query<AlertRuleModel>(`
      SELECT ar.*, s.name AS service_name, s.target AS service_target,
             h.name AS host_name
      FROM alert_rules ar
      LEFT JOIN services s ON s.id = ar.service_id
      LEFT JOIN hosts h ON h.id = COALESCE(ar.host_id, s.host_id)
      ORDER BY ar.created_at DESC
    `);
    return result.rows;
  }

  async createRule(dto: CreateAlertRuleDto) {
    const type = (dto.rule_type || 'AVAILABILITY').toUpperCase();
    const serviceId = dto.service_id ?? null;
    const hostId = dto.host_id ?? null;
    const threshold = dto.threshold ?? (type === 'AVAILABILITY' ? 3 : 80);
    if (type === 'AVAILABILITY' ? !serviceId || hostId !== null : !hostId || serviceId !== null) {
      throw new ConflictException(
        type === 'AVAILABILITY'
          ? 'Availability rules require a service_id only'
          : 'Metric rules require a host_id only',
      );
    }
    if (type === 'AVAILABILITY' && (threshold < 1 || threshold > 100)) {
      throw new ConflictException('Availability threshold must be between 1 and 100');
    }
    const target = type === 'AVAILABILITY'
      ? await this.database.query(
        'SELECT id FROM services WHERE id = $1 AND is_active = TRUE',
        [serviceId],
      )
      : await this.database.query(
        'SELECT id FROM hosts WHERE id = $1 AND is_active = TRUE',
        [hostId],
      );
    if (!target.rows[0]) throw new NotFoundException('Active rule target not found');

    const result = await this.database.query<IncidentModel>(`
      INSERT INTO alert_rules
        (service_id, host_id, name, rule_type, condition_type, threshold,
         severity, cooldown_seconds, is_active)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `, [
      serviceId,
      type === 'AVAILABILITY' ? null : hostId,
      dto.name.trim(),
      type,
      type === 'AVAILABILITY' ? 'CONSECUTIVE_FAILURES' : 'GREATER_THAN',
      threshold,
      (dto.severity || 'WARNING').toUpperCase(),
      dto.cooldown_seconds ?? 300,
      dto.is_active ?? true,
    ]);
    return result.rows[0];
  }

  async updateRule(id: number, dto: UpdateAlertRuleDto) {
    const type = (dto.rule_type || 'AVAILABILITY').toUpperCase();
    const threshold = dto.threshold ?? (type === 'AVAILABILITY' ? 3 : 80);
    if (type === 'AVAILABILITY' && (threshold < 1 || threshold > 100)) {
      throw new ConflictException('Availability threshold must be between 1 and 100');
    }
    const result = await this.database.query<IncidentModel>(`
      UPDATE alert_rules
      SET name = $1, threshold = $2, severity = $3, cooldown_seconds = $4,
          is_active = $5, updated_at = NOW()
      WHERE id = $6
      RETURNING *
    `, [
      dto.name.trim(),
      threshold,
      (dto.severity || 'WARNING').toUpperCase(),
      dto.cooldown_seconds ?? 300,
      dto.is_active ?? true,
      id,
    ]);
    if (!result.rows[0]) throw new NotFoundException('Alert rule not found');
    return result.rows[0];
  }

  async toggleRule(id: number) {
    const result = await this.database.query(`
      UPDATE alert_rules
      SET is_active = NOT is_active, updated_at = NOW()
      WHERE id = $1
      RETURNING *
    `, [id]);
    if (!result.rows[0]) throw new NotFoundException('Alert rule not found');
    return result.rows[0];
  }

  async removeRule(id: number) {
    const result = await this.database.query(
      'DELETE FROM alert_rules WHERE id = $1 RETURNING id',
      [id],
    );
    if (!result.rows[0]) throw new NotFoundException('Alert rule not found');
  }

  async listIncidents(filter: IncidentFilterDto) {
    const values: unknown[] = [];
    const conditions: string[] = [];
    if (filter.status) {
      values.push(filter.status);
      conditions.push(`i.status = $${values.length}`);
    }
    if (filter.severity) {
      values.push(filter.severity);
      conditions.push(`i.severity = $${values.length}`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    values.push(filter.limit || 100, filter.offset || 0);
    const result = await this.database.query(`
      SELECT i.*, s.name AS service_name, s.target AS service_target,
             h.name AS host_name, ar.name AS rule_name
      FROM incidents i
      LEFT JOIN services s ON s.id = i.service_id
      LEFT JOIN hosts h ON h.id = i.host_id
      LEFT JOIN alert_rules ar ON ar.id = i.rule_id
      ${where}
      ORDER BY i.opened_at DESC, i.id DESC
      LIMIT $${values.length - 1} OFFSET $${values.length}
    `, values);
    return result.rows;
  }

  async findIncident(id: number) {
    const result = await this.database.query(`
      SELECT i.*, s.name AS service_name, s.target AS service_target,
             h.name AS host_name, ar.name AS rule_name
      FROM incidents i
      LEFT JOIN services s ON s.id = i.service_id
      LEFT JOIN hosts h ON h.id = i.host_id
      LEFT JOIN alert_rules ar ON ar.id = i.rule_id
      WHERE i.id = $1
    `, [id]);
    if (!result.rows[0]) throw new NotFoundException('Incident not found');
    return result.rows[0];
  }

  async acknowledgeIncident(id: number, actorId: string) {
    return this.changeIncidentStatus(id, 'OPEN', 'ACKNOWLEDGED', actorId);
  }

  async resolveIncident(id: number, actorId: string) {
    return this.changeIncidentStatus(id, ['OPEN', 'ACKNOWLEDGED'], 'RESOLVED', actorId);
  }

  async listEvents(limit: number, offset: number) {
    const result = await this.database.query(`
      SELECT ae.*, i.title AS incident_title, i.severity, i.status,
             u.username AS actor_username
      FROM alert_events ae
      JOIN incidents i ON i.id = ae.incident_id
      LEFT JOIN users u ON u.id = ae.actor_user_id
      ORDER BY ae.created_at DESC, ae.id DESC
      LIMIT $1 OFFSET $2
    `, [limit, offset]);
    return result.rows;
  }

  async evaluateServiceAlerts(serviceId: string, probe: ProbeResult): Promise<void> {
    const rules = await this.database.query<AlertRuleModel>(`
      SELECT ar.id, ar.name, ar.threshold, ar.severity, ar.cooldown_seconds,
             ar.rule_type, s.name AS service_name, s.host_id
      FROM alert_rules ar
      JOIN services s ON s.id = ar.service_id
      WHERE ar.service_id = $1 AND ar.rule_type = 'AVAILABILITY'
        AND ar.is_active = TRUE AND s.is_active = TRUE
    `, [serviceId]);
    for (const rule of rules.rows) {
      const target = {
        serviceId,
        hostId: String(rule.host_id),
        title: `${rule.service_name} is unavailable`,
      };
      if (probe.status === 'UP') {
        await this.resolveActive(rule, target, 'Service recovered and the incident was resolved');
        continue;
      }
      const history = await this.database.query<{ status: string }>(
        `SELECT status FROM probe_results
         WHERE service_id = $1 ORDER BY checked_at DESC, id DESC LIMIT $2`,
        [serviceId, rule.threshold],
      );
      if (history.rows.length !== rule.threshold ||
          history.rows.some((row) => row.status === 'UP')) continue;
      await this.raise(rule, target,
        `Service failed ${rule.threshold} consecutive checks. Latest status: ${probe.status}. Error: ${probe.error_message || 'No additional details'}`);
    }
  }

  async evaluateMetricAlerts(hostId: string, sample: MetricSampleModel): Promise<void> {
    const rules = await this.database.query<AlertRuleModel>(`
      SELECT id, name, rule_type, threshold, severity, cooldown_seconds
      FROM alert_rules
      WHERE host_id = $1 AND rule_type IN ('CPU', 'RAM', 'DISK') AND is_active = TRUE
    `, [hostId]);
    for (const rule of rules.rows) {
      const value = Number(
        rule.rule_type === 'CPU' ? sample.cpu_percent :
          rule.rule_type === 'RAM' ? sample.memory_percent : sample.disk_percent,
      );
      const target = {
        serviceId: null,
        hostId,
        title: `${rule.rule_type} threshold exceeded on host ${hostId}`,
      };
      if (value >= Number(rule.threshold)) {
        await this.raise(
          rule,
          target,
          `${rule.rule_type} usage is ${value}% (threshold ${rule.threshold}%)`,
        );
      } else {
        await this.resolveActive(
          rule,
          target,
          `${rule.rule_type} usage recovered to ${value}%`,
        );
      }
    }
  }

  private async raise(rule: AlertRuleModel, target: IncidentTarget, description: string) {
    await this.transaction(async (client) => {
      const incident = await this.findActive(client, rule.id, target);
      if (!incident) {
        const inserted = await client.query(`
          INSERT INTO incidents
            (rule_id, service_id, host_id, title, description, severity, status, last_alert_at)
          VALUES ($1, $2, $3, $4, $5, $6, 'OPEN', NOW())
          RETURNING id, status, occurrence_count
        `, [rule.id, target.serviceId, target.hostId, target.title, description, rule.severity]);
        const row = inserted.rows[0];
        await this.writeEvent(client, row.id, rule.id, 'TRIGGERED', description);
        return;
      }
      if (!this.cooldownExpired(incident.last_alert_at, rule.cooldown_seconds)) {
        await client.query(
          'UPDATE incidents SET last_seen_at = NOW(), description = $1 WHERE id = $2',
          [description, incident.id],
        );
        return;
      }
      await client.query(`
        UPDATE incidents
        SET occurrence_count = occurrence_count + 1, last_seen_at = NOW(),
            last_alert_at = NOW(), description = $1
        WHERE id = $2
      `, [description, incident.id]);
      await this.writeEvent(client, incident.id, rule.id, 'REPEATED', description);
    });
  }

  private async resolveActive(rule: AlertRuleModel, target: IncidentTarget, message: string) {
    await this.transaction(async (client) => {
      const active = await this.findActive(client, rule.id, target);
      if (!active) return;
      await client.query(`
        UPDATE incidents
        SET status = 'RESOLVED', resolved_at = NOW(), last_seen_at = NOW()
        WHERE id = $1
      `, [active.id]);
      await this.writeEvent(client, active.id, rule.id, 'RESOLVED', message);
    });
  }

  private async findActive(client: PoolClient, ruleId: string, target: IncidentTarget) {
    const key = `${ruleId}:${target.serviceId || 0}:${target.hostId || 0}`;
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [key]);
    const result = await client.query(`
      SELECT id, status, occurrence_count, last_alert_at
      FROM incidents
      WHERE rule_id = $1
        AND service_id IS NOT DISTINCT FROM $2
        AND host_id IS NOT DISTINCT FROM $3
        AND status IN ('OPEN', 'ACKNOWLEDGED')
      FOR UPDATE
    `, [ruleId, target.serviceId, target.hostId]);
    return result.rows[0] || null;
  }

  private async writeEvent(
    client: PoolClient,
    incidentId: string,
    ruleId: string,
    eventType: string,
    message: string,
    actorId: string | null = null,
  ) {
    await client.query(`
      INSERT INTO alert_events (incident_id, rule_id, actor_user_id, event_type, message)
      VALUES ($1, $2, $3, $4, $5)
    `, [incidentId, ruleId, actorId, eventType, message]);
  }

  private async changeIncidentStatus(
    id: number,
    from: string | string[],
    to: string,
    actorId: string,
  ) {
    const client = await this.database.connect();
    try {
      await client.query('BEGIN');
      const allowed = Array.isArray(from) ? from : [from];
      const result = await client.query(`
        UPDATE incidents
        SET status = $1::varchar,
            acknowledged_at = CASE WHEN $1::varchar = 'ACKNOWLEDGED' THEN NOW() ELSE acknowledged_at END,
            resolved_at = CASE WHEN $1::varchar = 'RESOLVED' THEN NOW() ELSE resolved_at END
        WHERE id = $2 AND status = ANY($3::text[])
        RETURNING *
      `, [to, id, allowed]);
      if (!result.rows[0]) {
        const existing = await client.query('SELECT status FROM incidents WHERE id = $1', [id]);
        if (!existing.rows[0]) throw new NotFoundException('Incident not found');
        throw new ConflictException(
          `Incident cannot be changed from status ${existing.rows[0].status}`,
        );
      }
      const message = to === 'ACKNOWLEDGED'
        ? 'Incident acknowledged'
        : 'Incident resolved';
      await this.writeEvent(
        client,
        result.rows[0].id,
        result.rows[0].rule_id,
        to,
        message,
        actorId,
      );
      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        this.logger.error(
          'Incident status transaction rollback failed',
          rollbackError instanceof Error ? rollbackError.stack : undefined,
        );
      }
      throw error;
    } finally {
      client.release();
    }
  }

  private async transaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.database.connect();
    try {
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        this.logger.error(
          'Alert transaction rollback failed',
          rollbackError instanceof Error ? rollbackError.stack : undefined,
        );
      }
      throw error;
    } finally {
      client.release();
    }
  }

  private cooldownExpired(lastAlertAt: Date | string | null, cooldown: number): boolean {
    return !lastAlertAt ||
      Date.now() - new Date(lastAlertAt).getTime() >= Number(cooldown) * 1000;
  }
}
