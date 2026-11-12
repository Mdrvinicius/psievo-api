import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export const Roles = (...papeis: string[]) => SetMetadata(ROLES_KEY, papeis);