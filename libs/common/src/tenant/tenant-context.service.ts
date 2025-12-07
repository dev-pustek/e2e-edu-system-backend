import { Injectable, Scope } from '@nestjs/common';
import { AsyncLocalStorage } from 'async_hooks';
import { Tenant } from '../database/entities/tenant.entity';

interface TenantContext {
  tenantId?: string;
  tenant?: Tenant;
}

/**
 * DEFAULT-scoped service using AsyncLocalStorage for tenant context
 * Works with the simplified login approach
 */
@Injectable({ scope: Scope.DEFAULT })
export class TenantContextService {
  private readonly als = new AsyncLocalStorage<TenantContext>();

  /**
   * Set the current tenant context
   */
  setTenant(tenant: Tenant): void {
    const store = this.als.getStore();
    if (store) {
      store.tenantId = tenant.id;
      store.tenant = tenant;
    } else {
      // If no store exists, create one using enterWith
      this.als.enterWith({ tenantId: tenant.id, tenant });
    }
  }

  /**
   * Get the current tenant ID from context
   */
  getTenantId(): string {
    const store = this.als.getStore();
    if (!store || !store.tenantId) {
      throw new Error('Tenant context not set');
    }
    return store.tenantId;
  }

  /**
   * Get the current full Tenant object from context
   */
  getTenant(): Tenant | undefined {
    const store = this.als.getStore();
    return store?.tenant;
  }

  /**
   * Run a function within a tenant context
   */
  run<T>(tenantId: string, callback: () => T): T {
    return this.als.run({ tenantId }, callback);
  }
}
