import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Min } from 'class-validator';

export class DashboardQueryDto {
  @IsOptional()
  @Transform(({ value }) => value ?? '24h')
  @IsIn(['24h', '7d'])
  range = '24h';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  host_id?: number;
}
