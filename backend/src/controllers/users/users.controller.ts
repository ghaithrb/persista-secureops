import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../../models/authentication.model';
import { CreateUserDto } from '../../validators/auth.validator';
import { Roles } from '../../middleware/auth/auth.decorators';
import { UpdateUserRoleDto } from '../../validators/users.validator';
import { UsersService } from '../../services/users/users.service';
import { dataView, listView, messageView } from '../../views/api-response.view';
import { API_ROUTES } from '../../routes/api-routes';

type AuthRequest = Request & { user: AuthenticatedUser };

@ApiTags('Users')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller(API_ROUTES.users.controller)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get(API_ROUTES.users.list)
  async list() {
    return listView(await this.users.list());
  }

  @Post()
  async create(@Body() dto: CreateUserDto) {
    const user = await this.users.create(dto.username, dto.password, dto.role);
    return dataView(user);
  }

  @Patch(API_ROUTES.users.role)
  async updateRole(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserRoleDto,
  ) {
    return dataView(await this.users.updateRole(id, dto.role));
  }

  @Delete(API_ROUTES.users.id)
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthRequest,
  ) {
    await this.users.remove(id, request.user.id);
    return messageView('User deleted');
  }
}
