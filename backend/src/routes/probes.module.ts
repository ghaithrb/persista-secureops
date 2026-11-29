import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AlertsModule } from './alerts.module';
import { ProbeTargetPolicyService } from '../services/probes/probe-target-policy.service';
import { ProbeSchedulerService } from '../services/probes/probe-scheduler.service';
import { ProbesController } from '../controllers/probes/probes.controller';
import { ProbesService } from '../services/probes/probes.service';
import { ProbesRepository } from '../repositories/probes.repository';

@Module({
  imports: [ScheduleModule.forRoot(), AlertsModule],
  controllers: [ProbesController],
  providers: [ProbesService, ProbesRepository, ProbeTargetPolicyService, ProbeSchedulerService],
})
export class ProbesModule {}
