import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PostgresRepository } from '../../repositories/postgres.repository';
import { IS_PUBLIC } from './auth.constants';
import { AuthenticatedUser, UserRole } from '../../models/authentication.model';

interface AccessTokenPayload {
  sub: string;
  username: string;
  role: UserRole;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
    private readonly database: PostgresRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string | undefined>;
      user?: AuthenticatedUser;
    }>();
    const authorization = request.headers.authorization;
    const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) throw new UnauthorizedException('Authentication required');

    let payload: AccessTokenPayload;
    try {
      payload = await this.jwtService.verifyAsync<AccessTokenPayload>(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
    if (!payload.sub || !payload.username ||
        !['ADMIN', 'READ_ONLY'].includes(payload.role)) {
      throw new UnauthorizedException('Invalid access token');
    }

    const currentUser = await this.database.query<{
      id: string;
      username: string;
      role: UserRole;
    }>(
      'SELECT id, username, role FROM users WHERE id = $1',
      [payload.sub],
    );
    if (!currentUser.rows[0]) {
      throw new UnauthorizedException('Account is no longer available');
    }
    request.user = {
      id: currentUser.rows[0].id,
      username: currentUser.rows[0].username,
      role: currentUser.rows[0].role,
    };
    return true;
  }
}
