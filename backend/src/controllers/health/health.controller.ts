import {
  Controller,
  Get,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PostgresRepository } from '../../repositories/postgres.repository';
import { Public } from '../../middleware/auth/auth.decorators';
import { healthView } from '../../views/api-response.view';
import { API_ROUTES } from '../../routes/api-routes';

@ApiTags('Health')
@Controller(API_ROUTES.health.controller)
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(private readonly database: PostgresRepository) {}

  @Public()
  @Get(API_ROUTES.health.status)
  @ApiOperation({ summary: 'Check API and PostgreSQL connectivity' })
  async check() {
    try {
      await this.database.query('SELECT 1');
      return healthView(true);
    } catch (error) {
      this.logger.error(
        'PostgreSQL health check failed',
        error instanceof Error ? error.stack : undefined,
      );
      throw new ServiceUnavailableException(healthView(false));
    }
  }
}
