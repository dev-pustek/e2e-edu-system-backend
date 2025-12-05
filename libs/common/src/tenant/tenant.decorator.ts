import { createParamDecorator, ExecutionContext } from '@nestjs/common';

interface RequestWithTenant extends Request {
  tenantId: string;
}

/**
 * Decorator to inject the current tenant ID into a route handler
 * @example
 * @Get()
 * findAll(@CurrentTenant() tenantId: string) {
 *   // tenantId is automatically injected from the request context
 * }
 */
export const CurrentTenant = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): string => {
    const request = ctx.switchToHttp().getRequest<RequestWithTenant>();
    return request.tenantId;
  },
);
