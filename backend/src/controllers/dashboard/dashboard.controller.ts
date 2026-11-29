import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DashboardQueryDto } from '../../validators/dashboard.validator';
import { DashboardService } from '../../services/dashboard/dashboard.service';
import { dataView } from '../../views/api-response.view';
import { API_ROUTES } from '../../routes/api-routes';

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller(API_ROUTES.dashboard.controller)
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get(API_ROUTES.dashboard.summary)
  async getDashboard(@Query() query: DashboardQueryDto) {
    return dataView(await this.dashboard.getDashboard(query));
  }
}
