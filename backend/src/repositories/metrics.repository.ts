import { Injectable } from '@nestjs/common';
import { MetricSampleModel } from '../models/metric-sample.model';
import { PostgresRepository } from './postgres.repository';

@Injectable()
export class MetricsRepository {
  constructor(private readonly postgres: PostgresRepository) {}

  async save(record: {
    hostId: number;
    cpuPercent: number;
    memoryPercent: number;
    diskPercent: number;
    diskDetails: string;
    availabilityStatus: string;
    sampledAt: Date;
  }): Promise<MetricSampleModel> {
    const result = await this.postgres.query<MetricSampleModel>(`
      INSERT INTO metric_samples
        (host_id, cpu_percent, memory_percent, disk_percent, disk_details,
         availability_status, sampled_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id, host_id, cpu_percent, memory_percent, disk_percent,
                disk_details, availability_status, sampled_at
    `, [
      record.hostId,
      record.cpuPercent,
      record.memoryPercent,
      record.diskPercent,
      record.diskDetails,
      record.availabilityStatus,
      record.sampledAt,
    ]);
    return result.rows[0];
  }

  async history(hostId: number): Promise<MetricSampleModel[]> {
    const result = await this.postgres.query<MetricSampleModel>(`
      SELECT id, host_id, cpu_percent, memory_percent, disk_percent,
             disk_details, availability_status, sampled_at
      FROM metric_samples
      WHERE host_id = $1 AND sampled_at >= NOW() - INTERVAL '30 days'
      ORDER BY sampled_at DESC
      LIMIT 500
    `, [hostId]);
    return result.rows;
  }

  async list(seconds: number, hostId: number | null): Promise<MetricSampleModel[]> {
    const result = await this.postgres.query<MetricSampleModel>(`
      SELECT ms.id, ms.host_id, h.name AS host_name,
             ms.cpu_percent, ms.memory_percent, ms.disk_percent,
             ms.disk_details, ms.availability_status, ms.sampled_at
      FROM metric_samples ms
      JOIN hosts h ON h.id = ms.host_id
      WHERE ms.sampled_at >= NOW() - ($1::integer * INTERVAL '1 second')
        AND ($2::bigint IS NULL OR ms.host_id = $2)
      ORDER BY ms.sampled_at DESC, ms.id DESC
      LIMIT 2000
    `, [seconds, hostId]);
    return result.rows;
  }

  async setAgentToken(hostId: number, tokenHash: string): Promise<boolean> {
    const result = await this.postgres.query(`
      UPDATE hosts SET agent_token_hash = $1, updated_at = NOW()
      WHERE id = $2 AND is_active = TRUE
      RETURNING id
    `, [tokenHash, hostId]);
    return result.rows.length > 0;
  }
}
