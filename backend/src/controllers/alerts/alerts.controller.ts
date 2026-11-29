import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthenticatedUser } from '../../models/authentication.model';
import { Roles } from '../../middleware/auth/auth.decorators';
import {
  AlertEventFilterDto,
  CreateAlertRuleDto,
  IncidentFilterDto,
  UpdateAlertRuleDto,
} from '../../validators/alerts.validator';
import { AlertsService } from '../../services/alerts/alerts.service';
import {
  collectionView,
  dataView,
  listView,
  messageView,
} from '../../views/api-response.view';
import { API_ROUTES } from '../../routes/api-routes';

type AuthRequest = Request & { user: AuthenticatedUser };

@ApiTags('Alerts')
@ApiBearerAuth()
@Controller(API_ROUTES.alerts.controller)
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  @Get(API_ROUTES.alerts.rules)
  async listRules() {
    return listView(await this.alerts.listRules());
  }

  @Post(API_ROUTES.alerts.rules)
  @Roles('ADMIN')
  async createRule(@Body() dto: CreateAlertRuleDto) {
    return dataView(await this.alerts.createRule(dto));
  }

  @Put(API_ROUTES.alerts.ruleId)
  @Roles('ADMIN')
  async updateRule(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAlertRuleDto,
  ) {
    return dataView(await this.alerts.updateRule(id, dto));
  }

  @Patch(API_ROUTES.alerts.toggleRule)
  @Roles('ADMIN')
  async toggleRule(@Param('id', ParseIntPipe) id: number) {
    return dataView(await this.alerts.toggleRule(id));
  }

  @Delete(API_ROUTES.alerts.ruleId)
  @Roles('ADMIN')
  async removeRule(@Param('id', ParseIntPipe) id: number) {
    await this.alerts.removeRule(id);
    return messageView('Alert rule deleted');
  }

  @Get(API_ROUTES.alerts.events)
  async listEvents(@Query() filter: AlertEventFilterDto) {
    const data = await this.alerts.listEvents(filter.limit || 100, filter.offset || 0);
    return collectionView(data);
  }

  @Get(API_ROUTES.alerts.incidents)
  async listIncidents(@Query() filter: IncidentFilterDto) {
    const data = await this.alerts.listIncidents(filter);
    return collectionView(data);
  }

  @Get(API_ROUTES.alerts.incidentId)
  async findIncident(@Param('id', ParseIntPipe) id: number) {
    return dataView(await this.alerts.findIncident(id));
  }

  @Patch(API_ROUTES.alerts.acknowledge)
  @Roles('ADMIN')
  async acknowledge(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthRequest,
  ) {
    return dataView(await this.alerts.acknowledgeIncident(id, request.user.id));
  }

  @Patch(API_ROUTES.alerts.resolve)
  @Roles('ADMIN')
  async resolve(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthRequest,
  ) {
    return dataView(await this.alerts.resolveIncident(id, request.user.id));
  }
}
