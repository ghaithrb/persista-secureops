import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Request } from 'express';
import { Observable, concatMap } from 'rxjs';
import { AuthenticatedUser, UserRole } from '../models/authentication.model';
import { AuditService } from '../services/audit/audit.service';

type AuditRequest = Request & { user?: AuthenticatedUser };

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly audit: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<AuditRequest>();
    const method = request.method.toUpperCase();
    const path = request.path;
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) ||
        ['/api/v1/auth/login', '/api/v1/auth/refresh',
          '/api/v1/auth/logout', '/api/v1/auth/bootstrap'].includes(path) ||
        path.endsWith('/metrics')) {
      return next.handle();
    }

    return next.handle().pipe(concatMap(async (response) => {
      const actor = request.user;
      const segments = path.split('/').filter(Boolean);
      const resource = segments[2] || segments[0] || 'unknown';
      await this.audit.record({
        actorId: actor?.id ?? null,
        username: actor?.username ?? null,
        role: actor?.role ?? null,
        action: method,
        resource,
        resourceId: typeof request.params.id === 'string' ? request.params.id : null,
        path,
      });
      return response;
    }));
  }
}
