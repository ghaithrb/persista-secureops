import { SetMetadata } from '@nestjs/common';
import { IS_PUBLIC, ROLES_KEY } from './auth.constants';

export const Public = () => SetMetadata(IS_PUBLIC, true);
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
