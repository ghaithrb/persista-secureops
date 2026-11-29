import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from '../controllers/auth/auth.controller';
import { AuthService } from '../services/auth/auth.service';
import { PasswordService } from '../services/auth/password.service';
import { JwtAuthGuard } from '../middleware/auth/jwt-auth.guard';
import { RolesGuard } from '../middleware/auth/roles.guard';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.getOrThrow<string>('JWT_ACCESS_SECRET');
        const expiresIn = Number(config.get<string>('JWT_ACCESS_TTL_SECONDS', '900'));
        if (Buffer.byteLength(secret, 'utf8') < 32) {
          throw new Error('JWT_ACCESS_SECRET must contain at least 32 bytes');
        }
        if (!Number.isInteger(expiresIn) || expiresIn < 60 || expiresIn > 86400) {
          throw new Error('JWT_ACCESS_TTL_SECONDS must be an integer between 60 and 86400');
        }
        return { secret, signOptions: { expiresIn } };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    PasswordService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [AuthService],
})
export class AuthModule {}
