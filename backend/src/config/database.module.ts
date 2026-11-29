import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool, PoolConfig } from 'pg';
import { DATABASE_POOL } from './database.constants';
import { PostgresRepository } from '../repositories/postgres.repository';

@Global()
@Module({
  providers: [
    {
      provide: DATABASE_POOL,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new Pool(config.getOrThrow<PoolConfig>('database')),
    },
    PostgresRepository,
  ],
  exports: [DATABASE_POOL, PostgresRepository],
})
export class DatabaseModule {}
