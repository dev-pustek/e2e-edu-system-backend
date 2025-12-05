import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  UnauthorizedException,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { Request } from 'express';
import { TenantContextService } from './tenant-context.service';
import { TenantService } from './tenant.service';
import { TenantStatus } from './enums/tenant-status.enum';

interface RequestWithTenant extends Request {
  tenantId: string;
}

@Injectable()
export class TenantInterceptor implements NestInterceptor {
  constructor(
    private readonly tenantContextService: TenantContextService,
    private readonly tenantService: TenantService,
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    const request = context.switchToHttp().getRequest<RequestWithTenant>();

    // Extract tenant ID from header (you can also use subdomain or JWT)
    const tenantId = request.headers['x-tenant-id'];

    if (!tenantId || typeof tenantId !== 'string') {
      throw new UnauthorizedException('Tenant ID is required');
    }

    // Validate tenant exists and is active
    const tenant = await this.tenantService.getTenant(tenantId);

    if (!tenant) {
      throw new UnauthorizedException('Invalid tenant');
    }

    if (tenant.status !== TenantStatus.ACTIVE && tenant.status !== TenantStatus.TRIAL) {
      throw new UnauthorizedException(`Tenant is ${tenant.status}. Please contact support.`);
    }

    // Set tenant context
    this.tenantContextService.setTenant(tenantId);
    request.tenantId = tenantId;

    return next.handle();
  }
}
