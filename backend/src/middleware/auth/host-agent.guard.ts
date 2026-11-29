import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { PostgresRepository } from '../../repositories/postgres.repository';
import { hashToken } from '../../utils/crypto.util';

@Injectable()
export class HostAgentGuard implements CanActivate {
  constructor(private readonly database: PostgresRepository) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const hostId = Number(request.params.id);
    const token = request.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!Number.isSafeInteger(hostId) || hostId < 1 || !token) {
      throw new UnauthorizedException('Invalid host agent credentials');
    }

    const tokenHash = hashToken(token);
    const host = await this.database.query(
      `SELECT id FROM hosts
       WHERE id = $1 AND agent_token_hash = $2 AND is_active = TRUE`,
      [hostId, tokenHash],
    );
    if (!host.rows[0]) {
      throw new UnauthorizedException('Invalid host agent credentials');
    }
    return true;
  }
}
