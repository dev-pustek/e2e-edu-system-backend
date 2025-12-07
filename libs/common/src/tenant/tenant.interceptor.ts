import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { Request } from 'express';
import { TenantContextService } from './tenant-context.service';
import { TenantService } from './tenant.service';
import { TenantStatus } from './enums/tenant-status.enum';
import { SKIP_TENANT_CHECK_KEY } from './decorators/skip-tenant-check.decorator';
import { OPTIONAL_TENANT_CHECK_KEY } from './decorators/optional-tenant-check.decorator';

interface RequestWithTenant extends Request {
  tenantId: string;
}

@Injectable()
export class TenantInterceptor implements NestInterceptor {
  constructor(
    private readonly tenantContextService: TenantContextService,
    private readonly tenantService: TenantService,
    private readonly reflector: Reflector,
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    const isSkipped = this.reflector.getAllAndOverride<boolean>(SKIP_TENANT_CHECK_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isSkipped) {
      return next.handle();
    }

    const isOptional = this.reflector.getAllAndOverride<boolean>(OPTIONAL_TENANT_CHECK_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const request = context.switchToHttp().getRequest<RequestWithTenant>();

    // Extract tenant ID from header
    const tenantId = request.headers['x-tenant-id'];

    if (!tenantId || typeof tenantId !== 'string') {
      if (isOptional) {
        return next.handle();
      }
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

    request.tenantId = tenantId;

    // With REQUEST scope, simply set the tenant - it's automatically isolated per request
    this.tenantContextService.setTenant(tenant);
    console.log('[TenantInterceptor] Tenant context set for request:', tenant.id);

    return next.handle();
  }
}
