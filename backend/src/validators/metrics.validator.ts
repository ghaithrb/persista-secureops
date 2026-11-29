import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class DiskMetricDto {
  @IsString()
  @MaxLength(500)
  mount!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  usagePercent!: number;
}

export class MetricUploadDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  cpuPercent!: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  memoryPercent!: number;

  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => DiskMetricDto)
  disks!: DiskMetricDto[];

  @IsIn(['UP', 'DOWN', 'UNKNOWN'])
  availabilityStatus!: string;

  @IsOptional()
  @IsDateString()
  collectedAt?: string;
}
