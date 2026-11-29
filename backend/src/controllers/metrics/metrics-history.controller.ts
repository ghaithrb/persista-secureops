import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MetricsQueryDto } from '../../validators/metrics-query.validator';
import { MetricsService } from '../../services/metrics/metrics.service';
import { collectionView } from '../../views/api-response.view';
import { API_ROUTES } from '../../routes/api-routes';

@ApiTags('Metrics')
@ApiBearerAuth()
@Controller(API_ROUTES.metrics.controller)
export class MetricsHistoryController {
  constructor(private readonly metrics: MetricsService) {}

  @Get(API_ROUTES.metrics.history)
  async list(@Query() query: MetricsQueryDto) {
    const data = await this.metrics.list(query);
    return collectionView(data);
  }
}
