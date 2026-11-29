import { Module } from '@nestjs/common';
import { HostsController } from '../controllers/hosts/hosts.controller';
import { HostsService } from '../services/hosts/hosts.service';
import { HostsRepository } from '../repositories/hosts.repository';

@Module({
  controllers: [HostsController],
  providers: [HostsService, HostsRepository],
  exports: [HostsService],
})
export class HostsModule {}
