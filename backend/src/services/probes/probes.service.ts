import {
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { Socket } from 'node:net';
import { ProbesRepository } from '../../repositories/probes.repository';
import { AlertsService } from '../alerts/alerts.service';
import { ProbeTargetPolicyService } from './probe-target-policy.service';
import { ProbeResultModel } from '../../models/probe-result.model';

interface ProbeOutcome {
  status: 'UP' | 'DOWN' | 'ERROR';
  response_time_ms: number | null;
  status_code: number | null;
  error_message: string | null;
}

@Injectable()
export class ProbesService {
  private readonly logger = new Logger(ProbesService.name);

  constructor(
    private readonly probes: ProbesRepository,
    private readonly targetPolicy: ProbeTargetPolicyService,
    private readonly alerts: AlertsService,
  ) {}

  async run(serviceId: number) {
    const service = await this.probes.findActiveTarget(serviceId);
    if (!service) throw new NotFoundException('Active service not found');
    let outcome: ProbeOutcome;
    try {
      const target = await this.targetPolicy.resolveAuthorized(
        service.service_type,
        service.target,
        service.port,
      );
      outcome = service.service_type === 'HTTP'
        ? await this.checkHttp(target)
        : await this.checkTcp(target);
    } catch (error) {
      outcome = {
        status: 'ERROR',
        response_time_ms: null,
        status_code: null,
        error_message: error instanceof Error ? error.message : 'Target validation failed',
      };
    }

    const saved = await this.probes.save(serviceId, outcome);
    try {
      await this.alerts.evaluateServiceAlerts(serviceId.toString(), saved);
    } catch (error) {
      this.logger.error(
        `Alert evaluation failed after probe for service ${serviceId}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
    return saved;
  }

  async latest(serviceId: number) {
    const result = await this.probes.latest(serviceId);
    if (!result) throw new NotFoundException('No probe result found for this service');
    return result;
  }

  async history(serviceId: number) {
    if (!await this.probes.serviceExists(serviceId)) {
      throw new NotFoundException('Service not found');
    }
    return this.probes.history(serviceId);
  }

  private async checkHttp(target: Awaited<ReturnType<ProbeTargetPolicyService['resolveAuthorized']>>): Promise<ProbeOutcome> {
    const started = Date.now();
    return new Promise((resolve) => {
      const requestFunction = target.url?.protocol === 'https:' ? httpsRequest : httpRequest;
      const request = requestFunction(target.url!, {
        lookup: (_hostname, options, callback) => {
          if (options?.all) {
            callback(null, [{ address: target.address, family: target.family }]);
          } else {
            callback(null, target.address, target.family);
          }
        },
      }, (response) => {
        response.resume();
        resolve({
          status: response.statusCode !== undefined &&
            response.statusCode >= 200 && response.statusCode < 400 ? 'UP' : 'DOWN',
          response_time_ms: Date.now() - started,
          status_code: response.statusCode ?? null,
          error_message: null,
        });
      });
      request.setTimeout(10000, () => request.destroy(new Error('Request timed out')));
      request.on('error', (error) => resolve({
        status: 'DOWN',
        response_time_ms: Date.now() - started,
        status_code: null,
        error_message: `${'code' in error && typeof error.code === 'string' ? error.code : 'UNKNOWN'}: ${error.message}`,
      }));
      request.end();
    });
  }

  private async checkTcp(
    target: Awaited<ReturnType<ProbeTargetPolicyService['resolveAuthorized']>>,
  ): Promise<ProbeOutcome> {
    const started = Date.now();
    return new Promise((resolve) => {
      const socket = new Socket();
      let finished = false;
      const finish = (outcome: ProbeOutcome) => {
        if (finished) return;
        finished = true;
        socket.destroy();
        resolve(outcome);
      };
      socket.setTimeout(5000);
      socket.connect({
        port: target.port,
        host: target.address,
        family: target.family,
      }, () => finish({
        status: 'UP',
        response_time_ms: Date.now() - started,
        status_code: null,
        error_message: null,
      }));
      socket.on('timeout', () => finish({
        status: 'DOWN',
        response_time_ms: Date.now() - started,
        status_code: null,
        error_message: 'TCP connection timed out',
      }));
      socket.on('error', (error) => finish({
        status: 'DOWN',
        response_time_ms: Date.now() - started,
        status_code: null,
        error_message: error.message,
      }));
    });
  }
}
