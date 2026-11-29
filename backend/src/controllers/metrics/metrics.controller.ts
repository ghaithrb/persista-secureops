import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
  Body,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Public, Roles } from '../../middleware/auth/auth.decorators';
import { HostAgentGuard } from '../../middleware/auth/host-agent.guard';
import { MetricUploadDto } from '../../validators/metrics.validator';
import { MetricsService } from '../../services/metrics/metrics.service';
import {
  collectionView,
  dataMessageView,
  dataView,
} from '../../views/api-response.view';
import { API_ROUTES } from '../../routes/api-routes';

@ApiTags('Metrics')
@Controller(API_ROUTES.metrics.host)
export class MetricsController {
  constructor(private readonly metrics: MetricsService) {}

  @Public()
  @UseGuards(HostAgentGuard)
  @Post(API_ROUTES.metrics.metrics)
  async upload(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MetricUploadDto,
  ) {
    return dataView(await this.metrics.save(id, dto));
  }

  @Get(API_ROUTES.metrics.metrics)
  @ApiBearerAuth()
  async history(@Param('id', ParseIntPipe) id: number) {
    const data = await this.metrics.history(id);
    return collectionView(data);
  }

  @Post(API_ROUTES.metrics.agentToken)
  @Roles('ADMIN')
  @ApiBearerAuth()
  async issueAgentToken(@Param('id', ParseIntPipe) id: number) {
    const token = await this.metrics.issueAgentToken(id);
    return dataMessageView(
      { token },
      'Copy this token now; it will not be shown again',
    );
  }
}
