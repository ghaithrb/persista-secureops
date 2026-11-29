import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { AuthModule } from './routes/auth.module';
import { DatabaseModule } from './config/database.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { HttpExceptionFilter } from './middleware/http-exception.filter';
import { DashboardModule } from './routes/dashboard.module';
import { HealthModule } from './routes/health.module';
import { HostsModule } from './routes/hosts.module';
import { ServicesModule } from './routes/services.module';
import { AlertsModule } from './routes/alerts.module';
import { MetricsModule } from './routes/metrics.module';
import { ProbesModule } from './routes/probes.module';
import { UsersModule } from './routes/users.module';
import { AuditModule } from './routes/audit.module';
import databaseConfig from './config/database.config';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [databaseConfig] }),
    DatabaseModule,
    AuthModule,
    DashboardModule,
    HealthModule,
    HostsModule,
    ServicesModule,
    AlertsModule,
    MetricsModule,
    ProbesModule,
    UsersModule,
    AuditModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
  ],
})
export class AppModule {}
