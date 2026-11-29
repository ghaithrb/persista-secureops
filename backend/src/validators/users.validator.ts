import { IsIn } from 'class-validator';
import type { UserRole } from '../models/authentication.model';

export class UpdateUserRoleDto {
  @IsIn(['ADMIN', 'READ_ONLY'])
  role!: UserRole;
}
