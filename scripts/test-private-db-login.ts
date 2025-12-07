import { NestFactory } from '@nestjs/core';
import { TenantService } from '@app/common/tenant/tenant.service';
import { AuthService } from '@app/identity/auth/auth.service';
import { TenantContextService } from '@app/common/tenant/tenant-context.service';
import { Role } from '@app/common/enums/role.enum';
import * as bcrypt from 'bcrypt';
import { AppModule } from '../apps/e2e-edu-sistem/src/app.module';

/**
 * Test private database login flow
 *
 * This script simulates the exact login flow for a user in a private database
 */

async function testPrivateDbLogin() {
  console.log('🧪 Testing Private Database Login Flow\n');

  const app = await NestFactory.create(AppModule);
  await app.init();

  const tenantService = app.get(TenantService);
  const authService = app.get(AuthService);
  const tenantContextService = app.get(TenantContextService);

  try {
    // Step 1: Create a private tenant
    console.log('Step 1: Creating private tenant...');
    const tenant = await tenantService.createTenant({
      name: 'Test Private School',
      slug: 'test-private-' + Date.now(),
      email: 'admin@test-private.com',
      password: 'TempPass123',
      subscriptionTier: 'premium',
      isPrivateDb: true,
    } as any);

    console.log(`✓ Tenant created: ${tenant.id}`);
    console.log(`  Has private DB: ${tenant.dbConfig ? 'Yes' : 'No'}\n`);

    // Step 2: Create a user in the private database
    console.log('Step 2: Creating user in private database...');
    const userEmail = 'testuser@test-private.com';
    const userPassword = 'TestPassword123';

    const user = await tenantContextService.run(tenant.id, async () => {
      tenantContextService.setTenant(tenant);

      return authService.createUser({
        email: userEmail,
        password: userPassword,
        firstName: 'Test',
        lastName: 'User',
        tenantId: tenant.id,
        role: Role.TENANT_ADMIN,
      });
    });

    console.log(`✓ User created: ${user.id}`);
    console.log(`  Email: ${userEmail}\n`);

    // Step 3: Simulate login (with tenant context)
    console.log('Step 3: Simulating login WITH tenant context...');

    const loginResult = await tenantContextService.run(tenant.id, async () => {
      tenantContextService.setTenant(tenant);

      console.log('  - Tenant context set');
      console.log(`  - Tenant ID: ${tenant.id}`);

      // This simulates what happens during login
      const validatedUser = await authService.validateUser(userEmail, userPassword);

      if (validatedUser) {
        console.log('  ✓ User validated successfully!');
        return authService.login(validatedUser);
      } else {
        console.log('  ✗ User validation FAILED');
        return null;
      }
    });

    if (loginResult) {
      console.log('\n✅ LOGIN SUCCESS!');
      console.log('Access Token:', loginResult.access_token.substring(0, 50) + '...');
    } else {
      console.log('\n❌ LOGIN FAILED!');
      console.log('The user validation returned null');
    }

    // Step 4: Test login WITHOUT tenant context (should fail)
    console.log('\n\nStep 4: Testing login WITHOUT tenant context (should fail)...');
    try {
      const failedLogin = await authService.validateUser(userEmail, userPassword);
      if (failedLogin) {
        console.log('⚠️  WARNING: Login succeeded without tenant context (unexpected!)');
      } else {
        console.log('✓ Login correctly failed without tenant context');
      }
    } catch (error: unknown) {
      console.log(
        '✓ Login correctly threw error without tenant context:',
        (error as Error).message,
      );
    }

    // Cleanup
    console.log('\n\nCleaning up...');
    await tenantService.deleteTenant(tenant.id);
    console.log('✓ Tenant deleted');
  } catch (error: unknown) {
    console.error('\n❌ Test failed with error:', (error as Error).message);
    console.error('Stack:', (error as Error).stack);
  } finally {
    await app.close();
  }
}

testPrivateDbLogin().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
