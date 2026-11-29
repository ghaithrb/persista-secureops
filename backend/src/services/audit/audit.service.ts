import { Injectable } from '@nestjs/common';
import { AuditRecord } from '../../models/audit-log.model';
import { AuditRepository } from '../../repositories/audit.repository';

@Injectable()
export class AuditService {
  constructor(private readonly repository: AuditRepository) {}

  record(event: AuditRecord): Promise<void> {
    return this.repository.record(event);
  }
}
