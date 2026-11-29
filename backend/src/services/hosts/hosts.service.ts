import { Injectable, NotFoundException } from '@nestjs/common';
import { HostsRepository } from '../../repositories/hosts.repository';
import { CreateHostDto, UpdateHostDto } from '../../validators/hosts.validator';

@Injectable()
export class HostsService {
  constructor(private readonly hosts: HostsRepository) {}

  list() {
    return this.hosts.list();
  }

  async find(id: number) {
    const host = await this.hosts.find(id);
    if (!host) throw new NotFoundException('Host not found');
    return host;
  }

  async create(dto: CreateHostDto) {
    return this.hosts.create({
      name: dto.name.trim(),
      hostname: dto.hostname.trim(),
      ipAddress: dto.ip_address || null,
      environment: dto.environment ?? 'development',
      description: dto.description || null,
      isActive: dto.is_active ?? true,
    });
  }

  async update(id: number, dto: UpdateHostDto) {
    const host = await this.hosts.update(id, {
      name: dto.name.trim(),
      hostname: dto.hostname.trim(),
      ipAddress: dto.ip_address || null,
      environment: dto.environment ?? 'development',
      description: dto.description || null,
      isActive: dto.is_active ?? true,
    });
    if (!host) throw new NotFoundException('Host not found');
    return host;
  }

  async remove(id: number): Promise<void> {
    if (!await this.hosts.remove(id)) throw new NotFoundException('Host not found');
  }
}
