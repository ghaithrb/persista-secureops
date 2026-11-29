import { Module } from '@nestjs/common';
import { ServicesController } from '../controllers/services/services.controller';
import { ServicesService } from '../services/services/services.service';
import { ProbeTargetPolicyService } from '../services/probes/probe-target-policy.service';
import { ServicesRepository } from '../repositories/services.repository';

@Module({
  controllers: [ServicesController],
  providers: [ServicesService, ServicesRepository, ProbeTargetPolicyService],
  exports: [ServicesService],
})
export class ServicesModule {}
