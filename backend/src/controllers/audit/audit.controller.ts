import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { Roles } from '../../middleware/auth/auth.decorators';
import { AuditRepository } from '../../repositories/audit.repository';
import { collectionView } from '../../views/api-response.view';
import { API_ROUTES } from '../../routes/api-routes';

class AuditQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit = 100;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset = 0;
}

@ApiTags('Audit')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller(API_ROUTES.audit.controller)
export class AuditController {
  constructor(private readonly audits: AuditRepository) {}

  @Get(API_ROUTES.audit.list)
  async list(@Query() query: AuditQueryDto) {
    return collectionView(await this.audits.list(query.limit || 100, query.offset || 0));
  }
}
