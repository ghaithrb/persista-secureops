import { Injectable } from '@nestjs/common';
import { ProbeResultModel } from '../models/probe-result.model';
import { ActiveProbeTargetModel } from '../models/probe-target.model';
import { PostgresRepository } from './postgres.repository';

@Injectable()
export class ProbesRepository {
  constructor(private readonly postgres: PostgresRepository) {}

  async findActiveTarget(serviceId: number): Promise<ActiveProbeTargetModel | undefined> {
    const result = await this.postgres.query<ActiveProbeTargetModel>(`
      SELECT id, service_type, target, port
      FROM services WHERE id = $1 AND is_active = TRUE
    `, [serviceId]);
    return result.rows[0];
  }

  async save(serviceId: number, resultData: {
    status: 'UP' | 'DOWN' | 'ERROR';
    response_time_ms: number | null;
    status_code: number | null;
    error_message: string | null;
  }): Promise<ProbeResultModel> {
    const result = await this.postgres.query<ProbeResultModel>(`
      INSERT INTO probe_results
        (service_id, status, response_time_ms, status_code, error_message)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `, [
      serviceId,
      resultData.status,
      resultData.response_time_ms,
      resultData.status_code,
      resultData.error_message,
    ]);
    return result.rows[0];
  }

  async latest(serviceId: number): Promise<ProbeResultModel | undefined> {
    const result = await this.postgres.query<ProbeResultModel>(`
      SELECT id, service_id, status, response_time_ms, status_code,
             error_message, checked_at
      FROM probe_results
      WHERE service_id = $1
      ORDER BY checked_at DESC, id DESC
      LIMIT 1
    `, [serviceId]);
    return result.rows[0];
  }

  async serviceExists(serviceId: number): Promise<boolean> {
    const result = await this.postgres.query(
      'SELECT id FROM services WHERE id = $1',
      [serviceId],
    );
    return result.rows.length > 0;
  }

  async history(serviceId: number): Promise<ProbeResultModel[]> {
    const result = await this.postgres.query<ProbeResultModel>(`
      SELECT id, service_id, status, response_time_ms, status_code,
             error_message, checked_at
      FROM probe_results
      WHERE service_id = $1
      ORDER BY checked_at DESC, id DESC
      LIMIT 50
    `, [serviceId]);
    return result.rows;
  }
}
