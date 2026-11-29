import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../middleware/auth/auth.decorators';
import { ProbesService } from '../../services/probes/probes.service';
import {
  dataView,
  probeHistoryView,
  probeStatusView,
} from '../../views/api-response.view';
import { API_ROUTES } from '../../routes/api-routes';

@ApiTags('Probes')
@ApiBearerAuth()
@Controller(API_ROUTES.probes.controller)
export class ProbesController {
  constructor(private readonly probes: ProbesService) {}

  @Post(API_ROUTES.probes.probe)
  @Roles('ADMIN')
  async run(@Param('id', ParseIntPipe) id: number) {
    return dataView(await this.probes.run(id));
  }

  @Get(API_ROUTES.probes.status)
  async latest(@Param('id', ParseIntPipe) id: number) {
    return probeStatusView(id, await this.probes.latest(id));
  }

  @Get(API_ROUTES.probes.results)
  async history(@Param('id', ParseIntPipe) id: number) {
    return probeHistoryView(id, await this.probes.history(id));
  }
}
