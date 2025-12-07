import { User } from '@app/identity/entities/user.entity';
import { Tenant } from './tenant.entity';

// Entities that belong to the shared database (Global)
export const SHARED_ENTITIES = [Tenant, User];

// Entities that belong to the tenant's private database
// The Tenant entity itself should NOT be here to avoid creating the 'tenants' table in private DBs
export const TENANT_ENTITIES = [User];

export * from './tenant.entity';
