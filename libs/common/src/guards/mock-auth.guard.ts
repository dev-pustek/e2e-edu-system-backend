import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Role } from '../enums/role.enum';

interface RequestWithUser {
  user: {
    id: string;
    email: string;
    roles: string[];
    [key: string]: unknown;
  };
}

@Injectable()
export class MockAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestWithUser>();

    // Simulate authenticated Super Admin
    request.user = {
      id: 'mock-super-admin-id',
      email: 'admin@example.com',
      roles: [Role.SUPER_ADMIN],
    };

    return true;
  }
}
