import { NestFactory } from '@nestjs/core';
import { TenantService } from '@app/common/tenant/tenant.service';
import { TenantConnectionService } from '@app/common/database/tenant-connection.service';
import { TenantContextService } from '@app/common/tenant/tenant-context.service';
import * as bcrypt from 'bcrypt';
import { AppModule } from '../apps/e2e-edu-sistem/src/app.module';

/**
 * Reset password for a user
 *
 * Usage:
 *   npx ts-node -r tsconfig-paths/register scripts/reset-password.ts <email> <new-password> <tenant-id>
 *
 * Example:
 *   npx ts-node -r tsconfig-paths/register scripts/reset-password.ts admin@school.com NewPass123 abc-uuid
 */

async function resetPassword() {
  const app = await NestFactory.create(AppModule);
  await app.init();

  const email = process.argv[2];
  const newPassword = process.argv[3];
  const tenantId = process.argv[4];

  if (!email || !newPassword) {
    console.error('❌ Missing required arguments');
    console.log(
      'Usage: npx ts-node -r tsconfig-paths/register scripts/reset-password.ts <email> <new-password> [tenant-id]',
    );
    console.log('');
    console.log('Examples:');
    console.log(
      '  Super Admin: npx ts-node -r tsconfig-paths/register scripts/reset-password.ts admin@system.com NewPass123',
    );
    console.log(
      '  Tenant User: npx ts-node -r tsconfig-paths/register scripts/reset-password.ts user@school.com NewPass123 tenant-uuid',
    );
    process.exit(1);
  }

  const tenantService = app.get(TenantService);
  const tenantConnectionService = app.get(TenantConnectionService);
  const tenantContextService = app.get(TenantContextService);

  console.log('🔐 Resetting Password\n');
  console.log(`Email: ${email}`);
  console.log(`New Password: ${newPassword}`);
  console.log(`Tenant ID: ${tenantId || 'None (Shared DB)'}\n`);

  try {
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    if (tenantId) {
      // Reset password in tenant database
      const tenant = await tenantService.getTenant(tenantId);
      console.log(`Tenant: ${tenant.name}\n`);

      await tenantContextService.run(tenant.id, async () => {
        tenantContextService.setTenant(tenant);
        const connection = await tenantConnectionService.getTenantConnection(tenant);

        const result = await connection.query(
          'UPDATE users SET password = $1, updated_at = NOW() WHERE email = $2 RETURNING id, email',
          [hashedPassword, email],
        );

        if (result.length === 0) {
          console.log('❌ User not found in tenant database!');
          process.exit(1);
        }

        console.log('✅ Password updated successfully!');
        console.log(`   User ID: ${result[0].id}`);
        console.log(`   Email: ${result[0].email}`);
      });
    } else {
      // Reset password in shared database
      const dataSource = app.get('DataSource');
      const result = await dataSource.query(
        'UPDATE users SET password = $1, updated_at = NOW() WHERE email = $2 RETURNING id, email',
        [hashedPassword, email],
      );

      if (result.length === 0) {
        console.log('❌ User not found in shared database!');
        console.log('💡 Try providing a tenant ID if this is a tenant user');
        process.exit(1);
      }

      console.log('✅ Password updated successfully!');
      console.log(`   User ID: ${result[0].id}`);
      console.log(`   Email: ${result[0].email}`);
    }

    console.log('\n🔐 New Login Credentials:');
    console.log(`   Email: ${email}`);
    console.log(`   Password: ${newPassword}`);
    if (tenantId) {
      console.log(`   X-Tenant-ID: ${tenantId}`);
    }
  } catch (error: unknown) {
    console.error('\n❌ Error:', (error as Error).message);
    throw error;
  } finally {
    await app.close();
  }
}

resetPassword().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
