import {
  Repository,
  FindOptionsWhere,
  FindManyOptions,
  FindOneOptions,
  DeepPartial,
  SaveOptions,
  RemoveOptions,
} from 'typeorm';
import { Injectable, Scope, Inject } from '@nestjs/common';
import { TenantContextService } from '../tenant/tenant-context.service';
import { BaseEntity } from './base.entity';

/**
 * Base repository that automatically filters queries by tenant
 * All repositories should extend this class to ensure tenant isolation
 */
@Injectable({ scope: Scope.REQUEST })
export abstract class TenantAwareRepository<Entity extends BaseEntity> extends Repository<Entity> {
  constructor(
    @Inject(TenantContextService)
    protected readonly tenantContextService: TenantContextService,
  ) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    super(null as any, null as any);
  }

  /**
   * Get the current tenant ID from context
   */
  protected getTenantId(): string {
    const tenantId = this.tenantContextService.getTenantId();
    if (!tenantId) {
      throw new Error('Tenant context not set');
    }
    return tenantId;
  }

  /**
   * Add tenant filter to find options
   */
  protected addTenantFilter<T extends FindManyOptions<Entity>>(options?: T): T {
    const tenantId = this.getTenantId();
    const where = options?.where || {};

    // Handle array of where conditions
    if (Array.isArray(where)) {
      return {
        ...options,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-return
        where: where.map(condition => ({
          ...condition,
          tenantId,
        })),
      } as T;
    }

    return {
      ...options,
      where: {
        ...where,
        tenantId,
      },
    } as T;
  }

  /**
   * Override find to automatically filter by tenant
   */
  async find(options?: FindManyOptions<Entity>): Promise<Entity[]> {
    const filteredOptions = this.addTenantFilter(options);
    return super.find(filteredOptions);
  }

  /**
   * Override findOne to automatically filter by tenant
   */
  async findOne(options: FindOneOptions<Entity>): Promise<Entity | null> {
    const filteredOptions = this.addTenantFilter(options as FindManyOptions<Entity>);
    return super.findOne(filteredOptions as FindOneOptions<Entity>);
  }

  /**
   * Override findOneBy to automatically filter by tenant
   */
  async findOneBy(where: FindOptionsWhere<Entity>): Promise<Entity | null> {
    const tenantId = this.getTenantId();
    return super.findOneBy({
      ...where,
      tenantId,
    } as FindOptionsWhere<Entity>);
  }

  /**
   * Override save to automatically set tenant ID
   */
  async save<T extends DeepPartial<Entity>>(entity: T, options?: SaveOptions): Promise<T>;
  async save<T extends DeepPartial<Entity>>(entities: T[], options?: SaveOptions): Promise<T[]>;
  async save<T extends DeepPartial<Entity>>(
    entityOrEntities: T | T[],
    options?: SaveOptions,
  ): Promise<T | T[]> {
    const tenantId = this.getTenantId();

    if (Array.isArray(entityOrEntities)) {
      const entitiesWithTenant = entityOrEntities.map(entity => ({
        ...entity,
        tenantId: entity.tenantId || tenantId,
      }));

      return super.save(entitiesWithTenant as DeepPartial<Entity>[], options) as Promise<T[]>;
    }

    const entityWithTenant = {
      ...entityOrEntities,
      tenantId: entityOrEntities.tenantId || tenantId,
    };

    return super.save(entityWithTenant as DeepPartial<Entity>, options) as Promise<T>;
  }

  /**
   * Override remove to ensure tenant isolation
   */
  async remove(entity: Entity, options?: RemoveOptions): Promise<Entity>;
  async remove(entities: Entity[], options?: RemoveOptions): Promise<Entity[]>;
  async remove(
    entityOrEntities: Entity | Entity[],
    options?: RemoveOptions,
  ): Promise<Entity | Entity[]> {
    const tenantId = this.getTenantId();

    // Verify entities belong to current tenant
    const entities = Array.isArray(entityOrEntities) ? entityOrEntities : [entityOrEntities];

    for (const entity of entities) {
      if (entity.tenantId !== tenantId) {
        throw new Error(
          `Cannot remove entity from different tenant. Expected: ${tenantId}, Got: ${entity.tenantId}`,
        );
      }
    }

    if (Array.isArray(entityOrEntities)) {
      return super.remove(entityOrEntities, options);
    }
    return super.remove(entityOrEntities, options);
  }
}
