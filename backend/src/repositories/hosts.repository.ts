import { Injectable } from '@nestjs/common';
import { PostgresRepository } from './postgres.repository';
import { HostModel } from '../models/host.model';

const HOST_COLUMNS = `
  id, name, hostname, ip_address, environment, description,
  is_active, created_at, updated_at
`;

@Injectable()
export class HostsRepository {
  constructor(private readonly postgres: PostgresRepository) {}

  async list(): Promise<HostModel[]> {
    const result = await this.postgres.query<HostModel>(
      `SELECT ${HOST_COLUMNS} FROM hosts ORDER BY created_at DESC`,
    );
    return result.rows;
  }

  async find(id: number): Promise<HostModel | undefined> {
    const result = await this.postgres.query<HostModel>(
      `SELECT ${HOST_COLUMNS} FROM hosts WHERE id = $1`,
      [id],
    );
    return result.rows[0];
  }

  async create(record: {
    name: string;
    hostname: string;
    ipAddress: string | null;
    environment: string;
    description: string | null;
    isActive: boolean;
  }): Promise<HostModel> {
    const result = await this.postgres.query<HostModel>(
      `INSERT INTO hosts (name, hostname, ip_address, environment, description, is_active)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING ${HOST_COLUMNS}`,
      [
        record.name,
        record.hostname,
        record.ipAddress,
        record.environment,
        record.description,
        record.isActive,
      ],
    );
    return result.rows[0];
  }

  async update(id: number, record: {
    name: string;
    hostname: string;
    ipAddress: string | null;
    environment: string;
    description: string | null;
    isActive: boolean;
  }): Promise<HostModel | undefined> {
    const result = await this.postgres.query<HostModel>(
      `UPDATE hosts
       SET name = $1, hostname = $2, ip_address = $3, environment = $4,
           description = $5, is_active = $6, updated_at = NOW()
       WHERE id = $7
       RETURNING ${HOST_COLUMNS}`,
      [
        record.name,
        record.hostname,
        record.ipAddress,
        record.environment,
        record.description,
        record.isActive,
        id,
      ],
    );
    return result.rows[0];
  }

  async remove(id: number): Promise<boolean> {
    const result = await this.postgres.query(
      'DELETE FROM hosts WHERE id = $1 RETURNING id',
      [id],
    );
    return result.rows.length > 0;
  }
}
