import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PostgresRepository } from '../../repositories/postgres.repository';
import { AuthService } from '../auth/auth.service';
import { UserRole } from '../../models/authentication.model';
import { UserModel } from '../../models/user.model';

@Injectable()
export class UsersService {
  constructor(
    private readonly database: PostgresRepository,
    private readonly auth: AuthService,
  ) {}

  async list() {
    const result = await this.database.query<UserModel>(`
      SELECT id, username, role, created_at, updated_at
      FROM users ORDER BY created_at DESC, id DESC
    `);
    return result.rows;
  }

  create(username: string, password: string, role: UserRole) {
    return this.auth.createUser(username, password, role);
  }

  async updateRole(id: number, role: UserRole) {
    const client = await this.database.connect();
    try {
      await client.query('BEGIN');
      await client.query('LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE');
      const current = await client.query(
        'SELECT id, role FROM users WHERE id = $1 FOR UPDATE',
        [id],
      );
      if (!current.rows[0]) throw new NotFoundException('User not found');
      if (current.rows[0].role === 'ADMIN' && role !== 'ADMIN') {
        const admins = await client.query(
          "SELECT COUNT(*)::integer AS count FROM users WHERE role = 'ADMIN'",
        );
        if (admins.rows[0].count <= 1) {
          throw new ConflictException('At least one administrator must remain');
        }
      }
      const updated = await client.query<UserModel>(`
        UPDATE users SET role = $1, updated_at = NOW()
        WHERE id = $2
        RETURNING id, username, role, created_at, updated_at
      `, [role, id]);
      if (role !== current.rows[0].role) {
        await client.query('DELETE FROM sessions WHERE user_id = $1', [id]);
      }
      await client.query('COMMIT');
      return updated.rows[0];
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch {
        // The transaction may have already been rolled back by PostgreSQL.
      }
      throw error;
    } finally {
      client.release();
    }
  }

  async remove(id: number, actorId: string): Promise<void> {
    if (String(id) === actorId) {
      throw new ConflictException('You cannot delete your own account');
    }
    const client = await this.database.connect();
    try {
      await client.query('BEGIN');
      await client.query('LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE');
      const current = await client.query(
        'SELECT id, role FROM users WHERE id = $1 FOR UPDATE',
        [id],
      );
      if (!current.rows[0]) throw new NotFoundException('User not found');
      if (current.rows[0].role === 'ADMIN') {
        const admins = await client.query(
          "SELECT COUNT(*)::integer AS count FROM users WHERE role = 'ADMIN'",
        );
        if (admins.rows[0].count <= 1) {
          throw new ConflictException('At least one administrator must remain');
        }
      }
      await client.query('DELETE FROM users WHERE id = $1', [id]);
      await client.query('COMMIT');
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch {
        // The transaction may have already been rolled back by PostgreSQL.
      }
      throw error;
    } finally {
      client.release();
    }
  }
}
