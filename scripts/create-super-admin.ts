import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { Role } from '@app/common/enums/role.enum';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { AppModule } from '../apps/e2e-edu-sistem/src/app.module';

/**
 * Create a Super Admin user in the shared database
 *
 * Usage:
 *   npx ts-node -r tsconfig-paths/register scripts/create-super-admin.ts
 *
 * You can customize the credentials by editing this file or passing environment variables:
 *   ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=yourpassword npx ts-node -r tsconfig-paths/register scripts/create-super-admin.ts
 */

async function createSuperAdmin() {
  const app = await NestFactory.create(AppModule);
  await app.init();

  const dataSource = app.get(DataSource);

  // Get credentials from environment or use defaults
  const email = process.env.ADMIN_EMAIL || 'admin@system.com';
  const password = process.env.ADMIN_PASSWORD || 'Admin@123456';
  const firstName = process.env.ADMIN_FIRST_NAME || 'Super';
  const lastName = process.env.ADMIN_LAST_NAME || 'Admin';

  console.log('🔧 Creating Super Admin...\n');
  console.log(`Email: ${email}`);
  console.log(`Password: ${password}`);
  console.log('');

  try {
    // Check if user already exists
    const existingUser = await dataSource.query('SELECT id, email FROM users WHERE email = $1', [
      email,
    ]);

    if (existingUser.length > 0) {
      console.log('⚠️  User with this email already exists!');
      console.log(`User ID: ${existingUser[0].id}`);
      console.log('');

      const updatePassword = process.argv.includes('--update-password');
      if (updatePassword) {
        const hashedPassword = await bcrypt.hash(password, 10);
        await dataSource.query('UPDATE users SET password = $1 WHERE email = $2', [
          hashedPassword,
          email,
        ]);
        console.log('✅ Password updated successfully!');
      } else {
        console.log('💡 To update the password, run with --update-password flag');
      }

      await app.close();
      return;
    }

    // Create System Tenant (required for Super Admin)
    let systemTenantId: string;
    const systemTenant = await dataSource.query("SELECT id FROM tenants WHERE slug = 'system'");

    if (systemTenant.length > 0) {
      systemTenantId = systemTenant[0].id;
      console.log('✓ Using existing System Tenant');
    } else {
      systemTenantId = uuidv4();
      await dataSource.query(
        `INSERT INTO tenants (id, name, slug, domain, status, subscription_tier, max_users, settings, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())`,
        [
          systemTenantId,
          'System',
          'system',
          'system.local',
          'active',
          'enterprise',
          999999,
          JSON.stringify({}),
        ],
      );
      console.log('✓ Created System Tenant');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create Super Admin user
    const userId = uuidv4();
    await dataSource.query(
      `INSERT INTO users (id, tenant_id, email, password, first_name, last_name, roles, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())`,
      [
        userId,
        systemTenantId,
        email,
        hashedPassword,
        firstName,
        lastName,
        [Role.SUPER_ADMIN],
        true,
      ],
    );

    console.log('✓ Created Super Admin user');
    console.log('');
    console.log('='.repeat(60));
    console.log('✅ Super Admin created successfully!');
    console.log('='.repeat(60));
    console.log('');
    console.log('📋 Login Credentials:');
    console.log(`   Email:    ${email}`);
    console.log(`   Password: ${password}`);
    console.log('');
    console.log('🔐 Login Instructions:');
    console.log('   1. Super Admin can login WITHOUT X-Tenant-ID header');
    console.log('   2. Use POST /api/v1/auth/login');
    console.log('   3. Body: { "email": "<email>", "password": "<password>" }');
    console.log('');
    console.log('💡 Example cURL:');
    console.log(`   curl -X POST http://localhost:3000/api/v1/auth/login \\`);
    console.log(`     -H "Content-Type: application/json" \\`);
    console.log(`     -d '{"email":"${email}","password":"${password}"}'`);
    console.log('');
  } catch (error: unknown) {
    console.error('❌ Error creating Super Admin:', (error as Error).message);
    throw error;
  } finally {
    await app.close();
  }
}

createSuperAdmin().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
