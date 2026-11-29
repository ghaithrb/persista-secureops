import { Injectable } from '@nestjs/common';
import { AuditLogModel, AuditRecord } from '../models/audit-log.model';
import { PostgresRepository } from './postgres.repository';

@Injectable()
export class AuditRepository {
  constructor(private readonly postgres: PostgresRepository) {}

  async list(limit: number, offset: number): Promise<AuditLogModel[]> {
    const result = await this.postgres.query<AuditLogModel>(`
      SELECT id, actor_user_id, actor_username, actor_role, action,
             resource, resource_id, request_path, created_at
      FROM audit_logs
      ORDER BY created_at DESC, id DESC
      LIMIT $1 OFFSET $2
    `, [limit, offset]);
    return result.rows;
  }

  async record(event: AuditRecord): Promise<void> {
    await this.postgres.query(`
      INSERT INTO audit_logs
        (actor_user_id, actor_username, actor_role, action, resource, resource_id, request_path)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [
      event.actorId,
      event.username,
      event.role,
      event.action,
      event.resource,
      event.resourceId,
      event.path,
    ]);
  }
}
