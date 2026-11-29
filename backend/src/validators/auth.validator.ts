import { IsIn, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import type { UserRole } from '../models/authentication.model';

export class LoginDto {
  @IsString()
  @Matches(/^[a-z0-9._-]{3,80}$/i)
  username!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  password!: string;
}

export class BootstrapDto {
  @IsString()
  @Matches(/^[a-z0-9._-]{3,80}$/i)
  username!: string;

  @IsString()
  @MinLength(12)
  @MaxLength(1024)
  password!: string;
}

export class CreateUserDto extends BootstrapDto {
  @IsIn(['ADMIN', 'READ_ONLY'])
  role: UserRole = 'READ_ONLY';
}
