import {
  ConflictException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PostgresRepository } from '../../repositories/postgres.repository';
import { AuthenticatedUser, UserRole } from '../../models/authentication.model';
import { PasswordService } from './password.service';
import { createOpaqueToken, hashToken } from '../../utils/crypto.util';

const REFRESH_TTL_SECONDS = Number(process.env.JWT_REFRESH_TTL_SECONDS || 2592000);
if (!Number.isInteger(REFRESH_TTL_SECONDS) ||
    REFRESH_TTL_SECONDS < 60 || REFRESH_TTL_SECONDS > 7776000) {
  throw new Error('JWT_REFRESH_TTL_SECONDS must be an integer between 60 and 7776000');
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly database: PostgresRepository,
    private readonly passwords: PasswordService,
    private readonly jwt: JwtService,
  ) {}

  async login(usernameInput: string, password: string): Promise<{
    user: AuthenticatedUser;
    accessToken: string;
    refreshToken: string;
  }> {
    const username = usernameInput.trim().toLowerCase();
    const result = await this.database.query<{
      id: string;
      username: string;
      role: UserRole;
      password_hash: string;
    }>(
      'SELECT id, username, role, password_hash FROM users WHERE username = $1',
      [username],
    );
    const row = result.rows[0];
    if (!row || !await this.passwords.verify(password, row.password_hash)) {
      throw new UnauthorizedException('Invalid username or password');
    }

    if (!row.password_hash.startsWith('$2')) {
      const upgradedHash = await this.passwords.hash(password);
      await this.database.query(
        'UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2',
        [upgradedHash, row.id],
      );
    }

    const user = { id: row.id, username: row.username, role: row.role };
    const refreshToken = createOpaqueToken();
    await this.storeRefreshToken(user.id, refreshToken);
    return { user, accessToken: await this.createAccessToken(user), refreshToken };
  }

  async refresh(refreshToken: string): Promise<{
    user: AuthenticatedUser;
    accessToken: string;
    refreshToken: string;
  }> {
    if (!refreshToken) throw new UnauthorizedException('Refresh token required');
    const client = await this.database.connect();
    try {
      await client.query('BEGIN');
      const tokenHash = hashToken(refreshToken);
      const result = await client.query<AuthenticatedUser>(
        `SELECT u.id, u.username, u.role
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = $1 AND s.expires_at > NOW()
         FOR UPDATE OF s`,
        [tokenHash],
      );
      const user = result.rows[0];
      if (!user) {
        await client.query('ROLLBACK');
        throw new UnauthorizedException('Invalid or expired refresh token');
      }

      const nextRefreshToken = createOpaqueToken();
      await client.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
      await client.query(
        `INSERT INTO sessions (user_id, token_hash, expires_at)
         VALUES ($1, $2, NOW() + ($3::integer * INTERVAL '1 second'))`,
        [user.id, hashToken(nextRefreshToken), REFRESH_TTL_SECONDS],
      );
      await client.query('COMMIT');
      return {
        user,
        accessToken: await this.createAccessToken(user),
        refreshToken: nextRefreshToken,
      };
    } catch (error) {
      try { await client.query('ROLLBACK'); } catch { /* transaction may already be closed */ }
      throw error;
    } finally {
      client.release();
    }
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) return;
    await this.database.query(
      'DELETE FROM sessions WHERE token_hash = $1',
      [hashToken(refreshToken)],
    );
  }

  async bootstrapAdmin(username: string, password: string): Promise<AuthenticatedUser> {
    const client = await this.database.connect();
    try {
      await client.query('BEGIN');
      await client.query('LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE');
      const existing = await client.query('SELECT id FROM users LIMIT 1');
      if (existing.rows.length) {
        await client.query('ROLLBACK');
        throw new ConflictException('Initial administrator already exists');
      }
      const passwordHash = await this.passwords.hash(password);
      const result = await client.query<AuthenticatedUser>(
        `INSERT INTO users (username, password_hash, role)
         VALUES ($1, $2, 'ADMIN')
         RETURNING id, username, role`,
        [username.trim().toLowerCase(), passwordHash],
      );
      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) {
      try { await client.query('ROLLBACK'); } catch { /* transaction may already be closed */ }
      throw error;
    } finally {
      client.release();
    }
  }

  async createUser(
    usernameInput: string,
    password: string,
    role: UserRole,
  ): Promise<AuthenticatedUser> {
    const passwordHash = await this.passwords.hash(password);
    try {
      const result = await this.database.query<AuthenticatedUser>(
        `INSERT INTO users (username, password_hash, role)
         VALUES ($1, $2, $3)
         RETURNING id, username, role`,
        [usernameInput.trim().toLowerCase(), passwordHash, role],
      );
      return result.rows[0];
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        throw new ConflictException('Username already exists');
      }
      throw error;
    }
  }

  private async createAccessToken(user: AuthenticatedUser): Promise<string> {
    return this.jwt.signAsync({
      sub: user.id,
      username: user.username,
      role: user.role,
    });
  }

  private async storeRefreshToken(userId: string, refreshToken: string): Promise<void> {
    try {
      await this.database.query(
        `INSERT INTO sessions (user_id, token_hash, expires_at)
         VALUES ($1, $2, NOW() + ($3::integer * INTERVAL '1 second'))`,
        [userId, hashToken(refreshToken), REFRESH_TTL_SECONDS],
      );
    } catch (error) {
      this.logger.error(
        'Unable to persist authenticated session',
        error instanceof Error ? error.stack : undefined,
      );
      throw new ServiceUnavailableException('Unable to create authenticated session');
    }
  }
}
