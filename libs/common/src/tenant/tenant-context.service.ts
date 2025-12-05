import { Injectable, Scope } from '@nestjs/common';
import { AsyncLocalStorage } from 'async_hooks';

interface TenantContext {
  tenantId?: string;
}

@Injectable({ scope: Scope.DEFAULT })
export class TenantContextService {
  private readonly asyncLocalStorage = new AsyncLocalStorage<TenantContext>();

  /**
   * Set the current tenant context
   */
  setTenant(tenantId: string): void {
    const store = this.asyncLocalStorage.getStore();
    if (store) {
      store.tenantId = tenantId;
    } else {
      this.asyncLocalStorage.enterWith({ tenantId });
    }
  }

  /**
   * Get the current tenant ID from context
   */
  getTenantId(): string | undefined {
    const store = this.asyncLocalStorage.getStore();
    return store?.tenantId;
  }

  /**
   * Clear the tenant context
   */
  clearTenant(): void {
    const store = this.asyncLocalStorage.getStore();
    if (store) {
      delete store.tenantId;
    }
  }

  /**
   * Run a function within a tenant context
   */
  run<T>(tenantId: string, callback: () => T): T {
    return this.asyncLocalStorage.run({ tenantId }, callback);
  }
}
