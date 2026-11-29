import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ServicesRepository } from '../../repositories/services.repository';
import { CreateServiceDto, UpdateServiceDto } from '../../validators/services.validator';
import { ProbeTargetPolicyService } from '../probes/probe-target-policy.service';

@Injectable()
export class ServicesService {
  constructor(
    private readonly services: ServicesRepository,
    private readonly targetPolicy: ProbeTargetPolicyService,
  ) {}

  async list() {
    return this.services.list();
  }

  async find(id: number) {
    const service = await this.services.find(id);
    if (!service) throw new NotFoundException('Service not found');
    return service;
  }

  async create(dto: CreateServiceDto) {
    const type = dto.service_type.toUpperCase();
    this.targetPolicy.assertAllowed(type, dto.target, dto.port);
    if (!await this.services.hasActiveHost(dto.host_id)) {
      throw new NotFoundException('Active host not found');
    }
    return this.services.create({
      hostId: dto.host_id,
      name: dto.name.trim(),
      type,
      target: dto.target.trim(),
      port: dto.port ?? null,
      labels: dto.labels ?? {},
      intervalSeconds: dto.check_interval_seconds ?? 60,
      isActive: dto.is_active ?? true,
    });
  }

  async update(id: number, dto: UpdateServiceDto) {
    const type = dto.service_type.toUpperCase();
    this.targetPolicy.assertAllowed(type, dto.target, dto.port);
    if (!await this.services.hasActiveHost(dto.host_id)) {
      throw new NotFoundException('Active host not found');
    }
    const service = await this.services.update(id, {
      hostId: dto.host_id,
      name: dto.name.trim(),
      type,
      target: dto.target.trim(),
      port: dto.port ?? null,
      labels: dto.labels ?? null,
      intervalSeconds: dto.check_interval_seconds ?? 60,
      isActive: dto.is_active ?? true,
    });
    if (!service) throw new NotFoundException('Service not found');
    return service;
  }

  async remove(id: number): Promise<void> {
    if (!await this.services.remove(id)) throw new NotFoundException('Service not found');
  }
}
