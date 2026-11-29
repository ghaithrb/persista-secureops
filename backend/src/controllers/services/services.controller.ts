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
import { CreateServiceDto, UpdateServiceDto } from '../../validators/services.validator';
import { ServicesService } from '../../services/services/services.service';

@ApiTags('Services')
@ApiBearerAuth()
@Controller(API_ROUTES.services.controller)
export class ServicesController {
  constructor(private readonly services: ServicesService) {}

  @Get(API_ROUTES.services.list)
  async list() {
    return listView(await this.services.list());
  }

  @Get(API_ROUTES.services.id)
  async find(@Param('id', ParseIntPipe) id: number) {
    return dataView(await this.services.find(id));
  }

  @Post()
  @Roles('ADMIN')
  async create(@Body() dto: CreateServiceDto) {
    return dataView(await this.services.create(dto));
  }

  @Put(':id')
  @Roles('ADMIN')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateServiceDto,
  ) {
    return dataView(await this.services.update(id, dto));
  }

  @Delete(':id')
  @Roles('ADMIN')
  async remove(@Param('id', ParseIntPipe) id: number) {
    await this.services.remove(id);
    return messageView('Service deleted successfully');
  }
}
