import { Injectable } from '@nestjs/common';
import { DashboardRepository } from '../../repositories/dashboard.repository';
import { DashboardQueryDto } from '../../validators/dashboard.validator';

const RANGES = {
  '24h': { seconds: 86400, bucketSeconds: 900 },
  '7d': { seconds: 604800, bucketSeconds: 3600 },
} as const;

function probeMaxAgeSeconds(): number {
  const value = Number(process.env.PROBE_MAX_AGE_SECONDS || 180);
  if (!Number.isInteger(value) || value < 60) {
    throw new Error('PROBE_MAX_AGE_SECONDS must be an integer of at least 60');
  }
  return value;
}

function metricMaxAgeSeconds(): number {
  const value = Number(process.env.METRIC_MAX_AGE_SECONDS || 180);
  if (!Number.isInteger(value) || value < 60) {
    throw new Error('METRIC_MAX_AGE_SECONDS must be an integer of at least 60');
  }
  return value;
}

@Injectable()
export class DashboardService {
  constructor(private readonly dashboard: DashboardRepository) {}

  getDashboard(query: DashboardQueryDto) {
    const range = RANGES[query.range as keyof typeof RANGES];
    const metricMaxAge = metricMaxAgeSeconds();
    return this.dashboard.load({
      range: query.range,
      rangeSeconds: range.seconds,
      bucketSeconds: range.bucketSeconds,
      probeMaxAgeSeconds: probeMaxAgeSeconds(),
      metricMaxAgeSeconds: metricMaxAge,
      hostId: query.host_id ?? null,
    });
  }
}
