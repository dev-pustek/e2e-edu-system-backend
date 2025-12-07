import { NestFactory } from '@nestjs/core';
import { AuthService } from '@app/identity/auth/auth.service';
import { Role } from '@app/common/enums/role.enum';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { AppModule } from '../apps/e2e-edu-sistem/src/app.module';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const authService = app.get(AuthService);
  const dataSource = app.get(DataSource);

  const email = `sysadmin-${Date.now()}@example.com`;
  const password = 'password123';
  const hashedPassword = await bcrypt.hash(password, 10);

  console.log(`Creating System Admin: ${email}...`);

  try {
    // 1. Manually create a SUPER_ADMIN in the shared database
    // We use raw query to bypass any repository logic
    const userId = require('crypto').randomUUID();
    const systemTenantId = require('crypto').randomUUID();

    // Create a dummy system tenant
    await dataSource.query(
      `INSERT INTO "tenants" ("id", "name", "slug", "status", "subscription_tier", "created_at", "updated_at")
       VALUES ($1, $2, $3, $4, $5, NOW(), NOW())`,
      [systemTenantId, 'System Tenant', `system-admin-tenant-${Date.now()}`, 'active', 'premium'],
    );

    await dataSource.query(
      `INSERT INTO "users" ("id", "email", "password", "first_name", "last_name", "roles", "is_active", "tenant_id", "created_at", "updated_at")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())`,
      [userId, email, hashedPassword, 'System', 'Admin', Role.SUPER_ADMIN, true, systemTenantId],
    );
    console.log('System Admin created in shared DB.');

    // 2. Attempt Login WITHOUT Tenant Context
    // We are NOT setting tenantContextService.setTenantId() here.
    console.log('Attempting login WITHOUT tenant context...');

    const user = await authService.validateUser(email, password);

    if (!user) {
      throw new Error('Login failed! User not found or invalid credentials.');
    }

    console.log('Login successful!', user.id);

    if (!user.roles.includes(Role.SUPER_ADMIN)) {
      throw new Error('User logged in but does not have SUPER_ADMIN role!');
    }
    console.log('User has SUPER_ADMIN role.');

    // 3. Verify Regular User CANNOT login without tenant context
    const regularEmail = `regular-${Date.now()}@example.com`;
    const regularUserId = require('crypto').randomUUID();
    await dataSource.query(
      `INSERT INTO "users" ("id", "email", "password", "first_name", "last_name", "roles", "is_active", "tenant_id", "created_at", "updated_at")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())`,
      [
        regularUserId,
        regularEmail,
        hashedPassword,
        'Regular',
        'User',
        Role.STUDENT,
        true,
        systemTenantId,
      ],
    );
    console.log('Regular user created in shared DB.');

    const regularUser = await authService.validateUser(regularEmail, password);
    if (regularUser) {
      throw new Error('Regular user logged in WITHOUT tenant context! This is a security risk.');
    }
    console.log('Regular user failed to login without tenant context (Correct).');

    // Cleanup
    console.log('Cleaning up...');
    await dataSource.query(`DELETE FROM "users" WHERE "email" IN ('${email}', '${regularEmail}')`);
    await dataSource.query(`DELETE FROM "tenants" WHERE "id" = '${systemTenantId}'`);
  } catch (error: unknown) {
    console.error('Verification failed:', error);
    process.exit(1);
  }

  await app.close();
}

bootstrap();
