import { Module } from '@nestjs/common';
import { AuthModule } from './auth.module';
import { UsersController } from '../controllers/users/users.controller';
import { UsersService } from '../services/users/users.service';

@Module({
  imports: [AuthModule],
  controllers: [UsersController],
  providers: [UsersService],
})
export class UsersModule {}
