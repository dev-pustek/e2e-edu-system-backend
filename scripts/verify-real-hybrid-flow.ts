import { DataSource } from 'typeorm';
import * as path from 'path';
import { config } from 'dotenv';
import { Client } from 'pg';
import { Tenant } from '../libs/common/src/database/entities/tenant.entity';
import { User } from '../libs/identity/src/entities/user.entity';
import { TenantStatus } from '../libs/common/src/tenant/enums/tenant-status.enum';
import { SubscriptionTier } from '../libs/common/src/tenant/enums/subscription-tier.enum';
import { Role } from '../libs/common/src/enums/role.enum';
import { TENANT_ENTITIES } from '../libs/common/src/database/entities';

config({ path: path.join(__dirname, '../.env') });

const SHARED_DB = process.env.DATABASE_NAME || 'edudb';
const PRIVATE_DB = 'edudb_tenant_test';
const DB_HOST = process.env.DATABASE_HOST || 'localhost';
const DB_PORT = parseInt(process.env.DATABASE_PORT || '5432');
const DB_USER = process.env.DATABASE_USER || process.env.DATABASE_USERNAME || 'postgres';
const DB_PASS = process.env.DATABASE_PASSWORD || 'postgres';

async function setupPrivateDatabase() {
  console.log(`\n🔄 Setting up private database: ${PRIVATE_DB}...`);
  const client = new Client({
    host: DB_HOST,
    port: DB_PORT,
    user: DB_USER,
    password: DB_PASS,
    database: 'postgres', // Connect to default DB to create new DB
  });

  try {
    await client.connect();
    // Check if DB exists
    const res = await client.query(`SELECT 1 FROM pg_database WHERE datname = '${PRIVATE_DB}'`);
    if (res.rowCount > 0) {
      console.log(`ℹ️ Database ${PRIVATE_DB} already exists. Dropping...`);
      // Terminate other connections first
      await client.query(`
        SELECT pg_terminate_backend(pg_stat_activity.pid)
        FROM pg_stat_activity
        WHERE pg_stat_activity.datname = '${PRIVATE_DB}'
        AND pid <> pg_backend_pid();
      `);
      await client.query(`DROP DATABASE "${PRIVATE_DB}"`);
    }

    await client.query(`CREATE DATABASE "${PRIVATE_DB}"`);
    console.log(`✅ Database ${PRIVATE_DB} created.`);
  } catch (err) {
    console.error('❌ Error creating database:', err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

async function verifyRealHybridFlow() {
  await setupPrivateDatabase();

  console.log('\n🔄 Connecting to Shared Database...');
  const sharedDataSource = new DataSource({
    type: 'postgres',
    host: DB_HOST,
    port: DB_PORT,
    username: DB_USER,
    password: DB_PASS,
    database: SHARED_DB,
    entities: [Tenant, User],
    synchronize: false, // Don't sync shared DB here, assume it's ready
  });

  await sharedDataSource.initialize();
  const tenantRepo = sharedDataSource.getRepository(Tenant);
  const userRepo = sharedDataSource.getRepository(User);

  // 1. Create Tenant with Private DB Config
  console.log('\n1. Creating Tenant with Private DB Config...');
  const tenantSlug = `real-hybrid-${Date.now()}`;
  const tenant = tenantRepo.create({
    name: 'Real Hybrid Tenant',
    slug: tenantSlug,
    status: TenantStatus.ACTIVE,
    subscriptionTier: SubscriptionTier.ENTERPRISE,
    dbConfig: {
      host: DB_HOST,
      port: DB_PORT,
      username: DB_USER,
      password: DB_PASS,
      database: PRIVATE_DB,
    },
  });
  await tenantRepo.save(tenant);
  console.log(`✅ Tenant created: ${tenant.name} (${tenant.id})`);

  // 2. Connect to Private DB directly to Sync Schema
  console.log('\n2. Syncing Private Database Schema...');
  const privateDataSource = new DataSource({
    type: 'postgres',
    host: DB_HOST,
    port: DB_PORT,
    username: DB_USER,
    password: DB_PASS,
    database: PRIVATE_DB,
    entities: TENANT_ENTITIES, // Only load tenant-specific entities
    synchronize: true, // Auto-sync for test
  });
  await privateDataSource.initialize();
  console.log('✅ Private Database Synced');

  // 3. Create User in Private DB
  console.log('\n3. Creating User in Private DB...');
  const privateUserRepo = privateDataSource.getRepository(User);
  const userEmail = `user-${Date.now()}@private.com`;
  const user = privateUserRepo.create({
    email: userEmail,
    password: 'password123',
    firstName: 'Private',
    lastName: 'User',
    roles: [Role.STUDENT],
    tenantId: tenant.id,
  });
  await privateUserRepo.save(user);
  console.log(`✅ User created in Private DB: ${user.email}`);

  // 4. Verify User is NOT in Shared DB
  console.log('\n4. Verifying Data Isolation...');
  const userInShared = await userRepo.findOneBy({ email: userEmail });
  if (userInShared) {
    console.error('❌ FAILURE: User found in Shared DB! Isolation failed.');
    process.exit(1);
  } else {
    console.log('✅ SUCCESS: User NOT found in Shared DB.');
  }

  // 5. Verify User IS in Private DB
  const userInPrivate = await privateUserRepo.findOneBy({ email: userEmail });
  if (userInPrivate) {
    console.log('✅ SUCCESS: User found in Private DB.');
  } else {
    console.error('❌ FAILURE: User NOT found in Private DB!');
    process.exit(1);
  }

  // 6. Verify Tenant Table does NOT exist in Private DB
  console.log('\n6. Verifying Schema Isolation (No Tenants table in Private DB)...');
  const hasTenantsTable = await privateDataSource.query(`
    SELECT EXISTS (
      SELECT FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name = 'tenants'
    );
  `);

  if (hasTenantsTable[0].exists) {
    console.error('❌ FAILURE: Tenants table FOUND in Private DB! Schema isolation failed.');
    process.exit(1);
  } else {
    console.log('✅ SUCCESS: Tenants table NOT found in Private DB.');
  }

  console.log('\n🎉 Real-world Hybrid Multi-tenancy Verified!');

  await sharedDataSource.destroy();
  await privateDataSource.destroy();
}

verifyRealHybridFlow().catch(err => {
  console.error(err);
  process.exit(1);
});
