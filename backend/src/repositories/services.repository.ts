import { Injectable } from '@nestjs/common';
import { PostgresRepository } from './postgres.repository';
import { ServiceModel } from '../models/service.model';

@Injectable()
export class ServicesRepository {
  constructor(private readonly postgres: PostgresRepository) {}

  async list(): Promise<ServiceModel[]> {
    const result = await this.postgres.query<ServiceModel>(`
      SELECT s.*, h.name AS host_name, h.hostname
      FROM services s
      JOIN hosts h ON h.id = s.host_id
      ORDER BY s.created_at DESC
    `);
    return result.rows;
  }

  async find(id: number): Promise<ServiceModel | undefined> {
    const result = await this.postgres.query<ServiceModel>(`
      SELECT s.*, h.name AS host_name, h.hostname
      FROM services s
      JOIN hosts h ON h.id = s.host_id
      WHERE s.id = $1
    `, [id]);
    return result.rows[0];
  }

  async hasActiveHost(hostId: number): Promise<boolean> {
    const result = await this.postgres.query(
      'SELECT id FROM hosts WHERE id = $1 AND is_active = TRUE',
      [hostId],
    );
    return result.rows.length > 0;
  }

  async create(record: {
    hostId: number;
    name: string;
    type: string;
    target: string;
    port: number | null;
    labels: Record<string, unknown>;
    intervalSeconds: number;
    isActive: boolean;
  }): Promise<ServiceModel> {
    const result = await this.postgres.query<ServiceModel>(`
      INSERT INTO services
        (host_id, name, service_type, target, port, labels, check_interval_seconds, is_active)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `, [
      record.hostId,
      record.name,
      record.type,
      record.target,
      record.port,
      record.labels,
      record.intervalSeconds,
      record.isActive,
    ]);
    return result.rows[0];
  }

  async update(id: number, record: {
    hostId: number;
    name: string;
    type: string;
    target: string;
    port: number | null;
    labels: Record<string, unknown> | null;
    intervalSeconds: number;
    isActive: boolean;
  }): Promise<ServiceModel | undefined> {
    const result = await this.postgres.query<ServiceModel>(`
      UPDATE services
      SET host_id = $1, name = $2, service_type = $3, target = $4, port = $5,
          labels = COALESCE($6, labels), check_interval_seconds = $7,
          is_active = $8, updated_at = NOW()
      WHERE id = $9
      RETURNING *
    `, [
      record.hostId,
      record.name,
      record.type,
      record.target,
      record.port,
      record.labels,
      record.intervalSeconds,
      record.isActive,
      id,
    ]);
    return result.rows[0];
  }

  async remove(id: number): Promise<boolean> {
    const result = await this.postgres.query(
      'DELETE FROM services WHERE id = $1 RETURNING id',
      [id],
    );
    return result.rows.length > 0;
  }
}
