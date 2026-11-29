import { Module } from '@nestjs/common';
import { AlertsModule } from './alerts.module';
import { MetricsController } from '../controllers/metrics/metrics.controller';
import { MetricsService } from '../services/metrics/metrics.service';
import { HostAgentGuard } from '../middleware/auth/host-agent.guard';
import { MetricsHistoryController } from '../controllers/metrics/metrics-history.controller';
import { MetricsRepository } from '../repositories/metrics.repository';

@Module({
  imports: [AlertsModule],
  controllers: [MetricsController, MetricsHistoryController],
  providers: [MetricsService, MetricsRepository, HostAgentGuard],
})
export class MetricsModule {}
