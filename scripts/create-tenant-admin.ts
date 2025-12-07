import { NestFactory } from '@nestjs/core';
import { TenantService } from '@app/common/tenant/tenant.service';
import { AuthService } from '@app/identity/auth/auth.service';
import { TenantContextService } from '@app/common/tenant/tenant-context.service';
import { Role } from '@app/common/enums/role.enum';
import { AppModule } from '../apps/e2e-edu-sistem/src/app.module';

/**
 * Create a Tenant with a Tenant Admin user
 *
 * Usage:
 *   npx ts-node -r tsconfig-paths/register scripts/create-tenant-admin.ts
 *
 * Environment variables (optional):
 *   TENANT_NAME="My School" TENANT_SLUG="my-school" ADMIN_EMAIL="admin@myschool.com" ADMIN_PASSWORD="password123" npx ts-node -r tsconfig-paths/register scripts/create-tenant-admin.ts
 */

async function createTenantAdmin() {
  const app = await NestFactory.create(AppModule);
  await app.init();

  const tenantService = app.get(TenantService);
  const authService = app.get(AuthService);
  const tenantContextService = app.get(TenantContextService);

  // Get configuration from environment or use defaults
  const tenantName = process.env.TENANT_NAME || 'Demo School';
  const tenantSlug = process.env.TENANT_SLUG || 'demo-school';
  const tenantEmail = process.env.TENANT_EMAIL || 'contact@demo-school.com';
  const isPrivateDb = process.env.PRIVATE_DB === 'true';

  const adminEmail = process.env.ADMIN_EMAIL || 'admin@demo-school.com';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123456';
  const adminFirstName = process.env.ADMIN_FIRST_NAME || 'Tenant';
  const adminLastName = process.env.ADMIN_LAST_NAME || 'Admin';

  console.log('🏫 Creating Tenant and Tenant Admin...\n');

  try {
    // 1. Create Tenant
    console.log('Step 1: Creating tenant...');
    console.log(`  Name: ${tenantName}`);
    console.log(`  Slug: ${tenantSlug}`);
    console.log(`  Private DB: ${isPrivateDb ? 'Yes' : 'No (Shared)'}`);

    const tenant = await tenantService.createTenant({
      name: tenantName,
      slug: tenantSlug,
      email: tenantEmail,
      password: adminPassword, // Initial password for tenant setup
      subscriptionTier: 'premium',
      isPrivateDb: isPrivateDb,
    } as any);

    console.log(`✓ Tenant created with ID: ${tenant.id}\n`);

    // 2. Create Tenant Admin user
    console.log('Step 2: Creating Tenant Admin user...');
    console.log(`  Email: ${adminEmail}`);
    console.log(`  Password: ${adminPassword}`);

    // Set tenant context to create user in the correct database
    const createdUser = await tenantContextService.run(tenant.id, async () => {
      tenantContextService.setTenant(tenant);

      return authService.createUser({
        email: adminEmail,
        password: adminPassword,
        firstName: adminFirstName,
        lastName: adminLastName,
        tenantId: tenant.id,
        role: Role.TENANT_ADMIN,
      });
    });

    console.log(`✓ Tenant Admin created with ID: ${createdUser.id}\n`);

    // 3. Display login instructions
    console.log('='.repeat(70));
    console.log('✅ Tenant and Tenant Admin created successfully!');
    console.log('='.repeat(70));
    console.log('');
    console.log('📋 Tenant Information:');
    console.log(`   Tenant ID:   ${tenant.id}`);
    console.log(`   Tenant Name: ${tenant.name}`);
    console.log(`   Tenant Slug: ${tenant.slug}`);
    console.log(
      `   Database:    ${isPrivateDb ? 'Private (tenant_' + tenant.slug + ')' : 'Shared'}`,
    );
    console.log('');
    console.log('🔐 Tenant Admin Login Credentials:');
    console.log(`   Email:    ${adminEmail}`);
    console.log(`   Password: ${adminPassword}`);
    console.log('');
    console.log('📡 Login Instructions:');
    console.log('   1. Use POST /api/v1/auth/login');
    console.log('   2. Include X-Tenant-ID header with the tenant ID');
    console.log('   3. Body: { "email": "<email>", "password": "<password>" }');
    console.log('');
    console.log('💡 Example cURL:');
    console.log(`   curl -X POST http://localhost:3000/api/v1/auth/login \\`);
    console.log(`     -H "Content-Type: application/json" \\`);
    console.log(`     -H "X-Tenant-ID: ${tenant.id}" \\`);
    console.log(`     -d '{"email":"${adminEmail}","password":"${adminPassword}"}'`);
    console.log('');
    console.log('🌐 Tenant Lookup (for frontend):');
    console.log(`   GET /api/v1/tenants/lookup?slug=${tenant.slug}`);
    console.log('');
  } catch (error: unknown) {
    console.error('❌ Error:', (error as Error).message);
    if ((error as Error).message.includes('already exists')) {
      console.log('\n💡 Tip: Change TENANT_SLUG to create a different tenant');
    }
    throw error;
  } finally {
    await app.close();
  }
}

createTenantAdmin().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
