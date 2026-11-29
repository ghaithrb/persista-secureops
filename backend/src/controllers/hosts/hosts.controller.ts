import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../middleware/auth/auth.decorators';
import { dataView, listView, messageView } from '../../views/api-response.view';
import { API_ROUTES } from '../../routes/api-routes';
import { CreateHostDto, UpdateHostDto } from '../../validators/hosts.validator';
import { HostsService } from '../../services/hosts/hosts.service';

@ApiTags('Hosts')
@ApiBearerAuth()
@Controller(API_ROUTES.hosts.controller)
export class HostsController {
  constructor(private readonly hosts: HostsService) {}

  @Get(API_ROUTES.hosts.list)
  async list() {
    return listView(await this.hosts.list());
  }

  @Get(API_ROUTES.hosts.id)
  async find(@Param('id', ParseIntPipe) id: number) {
    return dataView(await this.hosts.find(id));
  }

  @Post()
  @Roles('ADMIN')
  async create(@Body() dto: CreateHostDto) {
    return dataView(await this.hosts.create(dto));
  }

  @Put(':id')
  @Roles('ADMIN')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateHostDto,
  ) {
    return dataView(await this.hosts.update(id, dto));
  }

  @Delete(':id')
  @Roles('ADMIN')
  async remove(@Param('id', ParseIntPipe) id: number) {
    await this.hosts.remove(id);
    return messageView('Host deleted successfully');
  }
}
