import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PostgresRepository } from '../../repositories/postgres.repository';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard', () => {
  const createContext = (request: object): ExecutionContext => ({
    getHandler: jest.fn(),
    getClass: jest.fn(),
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext);

  it('uses the current database role instead of a stale JWT role', async () => {
    const jwt = {
      verifyAsync: jest.fn().mockResolvedValue({
        sub: '12',
        username: 'operator',
        role: 'ADMIN',
      }),
    } as unknown as JwtService;
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(false),
    } as unknown as Reflector;
    const database = {
      query: jest.fn().mockResolvedValue({
        rows: [{ id: '12', username: 'operator', role: 'READ_ONLY' }],
      }),
    } as unknown as PostgresRepository;
    const request = { headers: { authorization: 'Bearer access-token' } };
    const guard = new JwtAuthGuard(jwt, reflector, database);

    await expect(guard.canActivate(createContext(request))).resolves.toBe(true);
    expect(request).toHaveProperty('user', {
      id: '12',
      username: 'operator',
      role: 'READ_ONLY',
    });
  });
});
