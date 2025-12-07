import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { TenantService } from '@app/common/tenant/tenant.service';
import { TenantConnectionService } from '@app/common/database/tenant-connection.service';
import { AppModule } from '../apps/e2e-edu-sistem/src/app.module';

/**
 * Debug login issues by checking user existence and password
 *
 * Usage:
 *   npx ts-node -r tsconfig-paths/register scripts/debug-login.ts <email> <tenant-id>
 *
 * Example:
 *   npx ts-node -r tsconfig-paths/register scripts/debug-login.ts admin@demo-school.com abc-123-uuid
 */

async function debugLogin() {
  const app = await NestFactory.create(AppModule);
  await app.init();

  const email = process.argv[2];
  const tenantId = process.argv[3];

  if (!email) {
    console.error('❌ Please provide email as first argument');
    console.log(
      'Usage: npx ts-node -r tsconfig-paths/register scripts/debug-login.ts <email> [tenant-id]',
    );
    process.exit(1);
  }

  const dataSource = app.get(DataSource);
  const tenantService = app.get(TenantService);
  const tenantConnectionService = app.get(TenantConnectionService);

  console.log('🔍 Debugging Login Issue\n');
  console.log(`Email: ${email}`);
  console.log(`Tenant ID: ${tenantId || 'None (Super Admin login)'}\n`);

  try {
    if (tenantId) {
      // Check tenant-specific login
      console.log('Step 1: Fetching tenant...');
      const tenant = await tenantService.getTenant(tenantId);
      console.log(`✓ Tenant found: ${tenant.name} (${tenant.slug})`);
      console.log(`  Has private DB: ${tenant.dbConfig ? 'Yes' : 'No (Shared)'}\n`);

      console.log('Step 2: Getting tenant connection...');
      const connection = await tenantConnectionService.getTenantConnection(tenant);
      const isShared = connection === dataSource;
      console.log(`✓ Using ${isShared ? 'SHARED' : 'PRIVATE'} database\n`);

      console.log('Step 3: Looking for user in tenant database...');
      const users = await connection.query(
        'SELECT id, email, password, first_name, last_name, roles, is_active, tenant_id FROM users WHERE email = $1',
        [email],
      );

      if (users.length === 0) {
        console.log('❌ User NOT found in tenant database!');
        console.log('\n💡 Possible issues:');
        console.log('   1. User was created in wrong database');
        console.log('   2. Email is incorrect');
        console.log('   3. User was deleted');
        console.log('\n🔧 Solutions:');
        console.log(`   - Create user: POST /api/v1/users with tenantId: "${tenantId}"`);
        console.log(`   - Or register: POST /api/v1/auth/register with X-Tenant-ID: "${tenantId}"`);
      } else {
        const user = users[0];
        console.log('✅ User found!');
        console.log(`   ID: ${user.id}`);
        console.log(`   Email: ${user.email}`);
        console.log(`   Name: ${user.first_name} ${user.last_name}`);
        console.log(`   Roles: ${JSON.stringify(user.roles)}`);
        console.log(`   Active: ${user.is_active}`);
        console.log(`   Tenant ID: ${user.tenant_id}`);
        console.log(`   Password hash: ${user.password.substring(0, 20)}...`);

        if (!user.is_active) {
          console.log('\n⚠️  User account is INACTIVE!');
        }

        if (user.tenant_id !== tenantId) {
          console.log(
            `\n⚠️  User's tenant_id (${user.tenant_id}) doesn't match provided tenant (${tenantId})`,
          );
        }

        console.log('\n✅ User exists and should be able to login');
        console.log('\n💡 If login still fails, check:');
        console.log('   1. Password is correct');
        console.log('   2. X-Tenant-ID header matches tenant ID');
        console.log('   3. Check server logs for detailed error');
      }
    } else {
      // Check Super Admin login (shared database)
      console.log('Step 1: Looking for user in SHARED database...');
      const users = await dataSource.query(
        'SELECT id, email, password, first_name, last_name, roles, is_active, tenant_id FROM users WHERE email = $1',
        [email],
      );

      if (users.length === 0) {
        console.log('❌ User NOT found in shared database!');
        console.log('\n💡 This user might be in a tenant-specific database.');
        console.log('   Try running with tenant ID:');
        console.log(
          `   npx ts-node -r tsconfig-paths/register scripts/debug-login.ts ${email} <tenant-id>`,
        );
      } else {
        const user = users[0];
        console.log('✅ User found in shared database!');
        console.log(`   ID: ${user.id}`);
        console.log(`   Email: ${user.email}`);
        console.log(`   Name: ${user.first_name} ${user.last_name}`);
        console.log(`   Roles: ${JSON.stringify(user.roles)}`);
        console.log(`   Active: ${user.is_active}`);
        console.log(`   Tenant ID: ${user.tenant_id}`);

        const isSuperAdmin = user.roles && user.roles.includes('super_admin');
        if (isSuperAdmin) {
          console.log('\n✅ User is a Super Admin - can login WITHOUT X-Tenant-ID header');
        } else {
          console.log('\n⚠️  User is NOT a Super Admin - MUST login WITH X-Tenant-ID header');
          console.log(`   Use: X-Tenant-ID: ${user.tenant_id}`);
        }
      }
    }
  } catch (error: unknown) {
    console.error('\n❌ Error:', (error as Error).message);
  } finally {
    await app.close();
  }
}

debugLogin().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
