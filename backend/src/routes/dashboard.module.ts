import { Module } from '@nestjs/common';
import { DashboardController } from '../controllers/dashboard/dashboard.controller';
import { DashboardService } from '../services/dashboard/dashboard.service';
import { DashboardRepository } from '../repositories/dashboard.repository';

@Module({
  controllers: [DashboardController],
  providers: [DashboardService, DashboardRepository],
})
export class DashboardModule {}
