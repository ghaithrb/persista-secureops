import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { PostgresRepository } from '../../repositories/postgres.repository';
import { ProbesService } from './probes.service';

@Injectable()
export class ProbeSchedulerService {
  private readonly logger = new Logger(ProbeSchedulerService.name);
  private readonly nextRun = new Map<string, number>();
  private running = false;

  constructor(
    private readonly database: PostgresRepository,
    private readonly probes: ProbesService,
  ) {}

  @Interval(5000)
  async tick(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const result = await this.database.query<{
        id: string;
        check_interval_seconds: number;
      }>(`
        SELECT id, check_interval_seconds
        FROM services WHERE is_active = TRUE
      `);
      const now = Date.now();
      const activeIds = new Set(result.rows.map((row) => row.id));
      for (const id of this.nextRun.keys()) {
        if (!activeIds.has(id)) this.nextRun.delete(id);
      }
      const due = result.rows.filter((service) => {
        const key = String(service.id);
        if (now < (this.nextRun.get(key) || 0)) return false;
        this.nextRun.set(
          key,
          now + Math.max(60, Number(service.check_interval_seconds) || 60) * 1000,
        );
        return true;
      });
      await Promise.all(due.map(async ({ id }) => {
        try {
          await this.probes.run(Number(id));
        } catch (error) {
          this.logger.error(
            `Scheduled probe failed for service ${id}`,
            error instanceof Error ? error.stack : undefined,
          );
        }
      }));
    } catch (error) {
      this.logger.error(
        'Probe scheduler database query failed',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.running = false;
    }
  }
}
