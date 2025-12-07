import { DataSource } from 'typeorm';
import * as path from 'path';
import { config } from 'dotenv';
import { Tenant } from '../libs/common/src/database/entities/tenant.entity';
import { User } from '../libs/identity/src/entities/user.entity';
import { TenantStatus } from '../libs/common/src/tenant/enums/tenant-status.enum';
import { SubscriptionTier } from '../libs/common/src/tenant/enums/subscription-tier.enum';

config({ path: path.join(__dirname, '../.env') });

const DB_HOST = process.env.DATABASE_HOST || 'localhost';
const DB_PORT = parseInt(process.env.DATABASE_PORT || '5432');
const DB_USER = process.env.DATABASE_USER || process.env.DATABASE_USERNAME || 'postgres';
const DB_PASS = process.env.DATABASE_PASSWORD || 'postgres';
const DB_NAME = process.env.DATABASE_NAME || 'edudb';

async function verifyIsHybrid() {
  console.log('🔄 Connecting to Database...');
  const dataSource = new DataSource({
    type: 'postgres',
    host: DB_HOST,
    port: DB_PORT,
    username: DB_USER,
    password: DB_PASS,
    database: DB_NAME,
    entities: [Tenant, User],
    synchronize: false,
  });

  await dataSource.initialize();
  const tenantRepo = dataSource.getRepository(Tenant);

  // 1. Create a Hybrid Tenant (with dbConfig)
  console.log('\n1. Creating Hybrid Tenant...');
  const hybridTenant = tenantRepo.create({
    name: 'Hybrid Tenant Test',
    slug: `hybrid-${Date.now()}`,
    status: TenantStatus.ACTIVE,
    subscriptionTier: SubscriptionTier.ENTERPRISE,
    dbConfig: { some: 'config' }, // Dummy config
  });
  await tenantRepo.save(hybridTenant);

  // 2. Create a Shared Tenant (no dbConfig)
  console.log('\n2. Creating Shared Tenant...');
  const sharedTenant = tenantRepo.create({
    name: 'Shared Tenant Test',
    slug: `shared-${Date.now()}`,
    status: TenantStatus.ACTIVE,
    subscriptionTier: SubscriptionTier.FREE,
    dbConfig: null,
  });
  await tenantRepo.save(sharedTenant);

  // 3. Fetch and Verify
  console.log('\n3. Verifying isHybrid property...');

  const fetchedHybrid = await tenantRepo.findOneBy({ id: hybridTenant.id });
  const fetchedShared = await tenantRepo.findOneBy({ id: sharedTenant.id });

  if (!fetchedHybrid || !fetchedShared) {
    console.error('❌ FAILURE: Could not fetch created tenants');
    process.exit(1);
  }

  console.log(`Hybrid Tenant (${fetchedHybrid.name}): isHybrid = ${fetchedHybrid.isHybrid}`);
  console.log(`Shared Tenant (${fetchedShared.name}): isHybrid = ${fetchedShared.isHybrid}`);

  if (fetchedHybrid.isHybrid !== true) {
    console.error('❌ FAILURE: Hybrid tenant should have isHybrid=true');
    process.exit(1);
  }

  if (fetchedShared.isHybrid !== false) {
    console.error('❌ FAILURE: Shared tenant should have isHybrid=false');
    process.exit(1);
  }

  console.log('✅ SUCCESS: isHybrid property works correctly!');

  // Cleanup
  await tenantRepo.remove([fetchedHybrid, fetchedShared]);
  await dataSource.destroy();
}

verifyIsHybrid().catch(err => {
  console.error(err);
  process.exit(1);
});
