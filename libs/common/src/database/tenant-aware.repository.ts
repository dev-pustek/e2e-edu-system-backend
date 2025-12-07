import {
  Repository,
  FindOptionsWhere,
  FindManyOptions,
  FindOneOptions,
  DeepPartial,
  SaveOptions,
  RemoveOptions,
} from 'typeorm';
import type { EntityTarget } from 'typeorm';
import { Injectable, Scope, Inject } from '@nestjs/common';
import { TenantContextService } from '../tenant/tenant-context.service';
import { BaseEntity } from './base.entity';
import { TenantConnectionService } from './tenant-connection.service';

/**
 * Base repository that automatically filters queries by tenant
 * All repositories should extend this class to ensure tenant isolation
 */
@Injectable({ scope: Scope.REQUEST })
export abstract class TenantAwareRepository<Entity extends BaseEntity> extends Repository<Entity> {
  constructor(
    @Inject(TenantContextService)
    protected readonly tenantContextService: TenantContextService,
    @Inject(TenantConnectionService)
    protected readonly tenantConnectionService: TenantConnectionService,
    protected readonly entityTarget: EntityTarget<Entity>,
  ) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    super(entityTarget, null as any);
  }

  /**
   * Get the dynamic repository based on current tenant connection
   */
  protected async getDynamicRepository(): Promise<Repository<Entity>> {
    const tenant = this.tenantContextService.getTenant();
    if (!tenant) {
      throw new Error('Tenant context not set');
    }
    const dataSource = await this.tenantConnectionService.getTenantConnection(tenant);
    return dataSource.getRepository(this.entityTarget);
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
    const repo = await this.getDynamicRepository();
    const filteredOptions = this.addTenantFilter(options);
    return repo.find(filteredOptions);
  }

  /**
   * Override findOne to automatically filter by tenant
   */
  async findOne(options: FindOneOptions<Entity>): Promise<Entity | null> {
    const repo = await this.getDynamicRepository();
    const filteredOptions = this.addTenantFilter(options as FindManyOptions<Entity>);
    return repo.findOne(filteredOptions as FindOneOptions<Entity>);
  }

  /**
   * Override findOneBy to automatically filter by tenant
   */
  async findOneBy(where: FindOptionsWhere<Entity>): Promise<Entity | null> {
    const repo = await this.getDynamicRepository();
    const tenantId = this.getTenantId();
    return repo.findOneBy({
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
    const repo = await this.getDynamicRepository();
    const tenantId = this.getTenantId();

    if (Array.isArray(entityOrEntities)) {
      const entitiesWithTenant = entityOrEntities.map(entity => ({
        ...entity,
        tenantId: entity.tenantId || tenantId,
      }));

      return repo.save(entitiesWithTenant as DeepPartial<Entity>[], options) as Promise<T[]>;
    }

    const entityWithTenant = {
      ...entityOrEntities,
      tenantId: entityOrEntities.tenantId || tenantId,
    };

    return repo.save(entityWithTenant as DeepPartial<Entity>, options) as Promise<T>;
  }

  /**
   * Override create to use a dummy instance or plain object since we can't easily get a dynamic repo synchronously.
   * However, create() is synchronous.
   * We can just return the object as is, or use the entity target to create a new instance if it's a class.
   */
  create(): Entity;
  create(entityLike: DeepPartial<Entity>): Entity;
  create(entityLikeArray: DeepPartial<Entity>[]): Entity[];
  create(entityLikeOrArray?: DeepPartial<Entity> | DeepPartial<Entity>[]): Entity | Entity[] {
    // Since we can't get the dynamic repository synchronously, we mimic the behavior.
    // If it's just creating an object, we can do it manually.

    if (Array.isArray(entityLikeOrArray)) {
      return entityLikeOrArray.map(e => this.createSingle(e));
    }
    return this.createSingle(entityLikeOrArray);
  }

  private createSingle(entityLike?: DeepPartial<Entity>): Entity {
    // This is a simplified version. TypeORM's create does more (listeners, etc).
    // But for our usage in AuthService, it's mostly about instantiating the class.

    // We can try to instantiate the class if we have the constructor
    if (typeof this.entityTarget === 'function') {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call
      const entity = new (this.entityTarget as any)();
      if (entityLike) {
        Object.assign(entity, entityLike);
      }
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
      return entity;
    }

    // Fallback for schema-based entities (unlikely in this project)
    return entityLike as Entity;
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
    const repo = await this.getDynamicRepository();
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
      return repo.remove(entityOrEntities, options);
    }
    return repo.remove(entityOrEntities, options);
  }
}
