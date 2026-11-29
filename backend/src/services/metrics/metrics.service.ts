import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AlertsService } from '../alerts/alerts.service';
import { MetricUploadDto } from '../../validators/metrics.validator';
import { MetricsQueryDto } from '../../validators/metrics-query.validator';
import { MetricsRepository } from '../../repositories/metrics.repository';
import { createOpaqueToken, hashToken } from '../../utils/crypto.util';

@Injectable()
export class MetricsService {
  constructor(
    private readonly metrics: MetricsRepository,
    private readonly alerts: AlertsService,
  ) {}

  async save(hostId: number, dto: MetricUploadDto) {
    const sampledAt = new Date(dto.collectedAt || Date.now());
    if (Number.isNaN(sampledAt.getTime()) || sampledAt.getTime() > Date.now() + 300000) {
      throw new BadRequestException('Invalid collection timestamp');
    }
    const diskPercent = dto.disks.length
      ? Math.max(...dto.disks.map((disk) => disk.usagePercent))
      : 0;
    const sample = await this.metrics.save({
      hostId,
      cpuPercent: dto.cpuPercent,
      memoryPercent: dto.memoryPercent,
      diskPercent,
      diskDetails: JSON.stringify(dto.disks),
      availabilityStatus: dto.availabilityStatus,
      sampledAt,
    });
    await this.alerts.evaluateMetricAlerts(String(hostId), sample);
    return sample;
  }

  history(hostId: number) {
    return this.metrics.history(hostId);
  }

  list(query: MetricsQueryDto) {
    const seconds = query.range === '7d' ? 604800 : 86400;
    return this.metrics.list(seconds, query.host_id ?? null);
  }

  async issueAgentToken(hostId: number): Promise<string> {
    const token = createOpaqueToken(32);
    const tokenHash = hashToken(token);
    if (!await this.metrics.setAgentToken(hostId, tokenHash)) {
      throw new NotFoundException('Active host not found');
    }
    return token;
  }
}
