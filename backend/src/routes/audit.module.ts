import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AuditController } from '../controllers/audit/audit.controller';
import { AuditInterceptor } from '../middleware/audit.interceptor';
import { AuditService } from '../services/audit/audit.service';
import { AuditRepository } from '../repositories/audit.repository';

@Module({
  controllers: [AuditController],
  providers: [
    AuditService,
    AuditRepository,
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
  ],
})
export class AuditModule {}
