import { AuditRepository } from '../../repositories/audit.repository';
import { AuditRecord } from '../../models/audit-log.model';
import { AuditService } from './audit.service';

describe('AuditService', () => {
  const event: AuditRecord = {
    actorId: '4',
    username: 'admin',
    role: 'ADMIN',
    action: 'PATCH',
    resource: 'hosts',
    resourceId: '12',
    path: '/api/v1/hosts/12',
  };

  it('persists the audit event through the repository', async () => {
    const repository = {
      record: jest.fn().mockResolvedValue(undefined),
    } as unknown as AuditRepository;
    const service = new AuditService(repository);

    await service.record(event);

    expect(repository.record).toHaveBeenCalledWith(event);
  });

  it('surfaces persistence failures instead of silently losing audit records', async () => {
    const failure = new Error('database unavailable');
    const repository = {
      record: jest.fn().mockRejectedValue(failure),
    } as unknown as AuditRepository;
    const service = new AuditService(repository);

    await expect(service.record(event)).rejects.toBe(failure);
  });
});
