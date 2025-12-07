import { NestFactory } from '@nestjs/core';
import { AuthService } from '@app/identity/auth/auth.service';
import { TenantConnectionService } from '@app/common/database/tenant-connection.service';
import { Role } from '@app/common/enums/role.enum';
import { TenantService } from '@app/common/tenant/tenant.service';
import { INestApplication } from '@nestjs/common';
import { AppModule } from '../apps/e2e-edu-sistem/src/app.module';

const request = require('supertest');

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.init();

  const tenantConnectionService = app.get(TenantConnectionService);
  const dataSource = tenantConnectionService.getSharedDataSource();
  const authService = app.get(AuthService);
  const tenantService = app.get(TenantService);

  try {
    console.log('Starting Cross-Tenant User Creation Verification...');

    // 1. Create System Admin in Shared DB
    const systemAdminEmail = `sysadmin-cross-${Date.now()}@example.com`;
    const systemAdminId = require('crypto').randomUUID();
    const password = 'password123';
    const hashedPassword = await require('bcrypt').hash(password, 10);
    const systemTenantId = require('crypto').randomUUID();

    // Create dummy system tenant
    await dataSource.query(
      `INSERT INTO "tenants" ("id", "name", "slug", "status", "subscription_tier", "created_at", "updated_at")
       VALUES ($1, $2, $3, $4, $5, NOW(), NOW())`,
      [systemTenantId, 'System Tenant', `sys-tenant-${Date.now()}`, 'active', 'premium'],
    );

    await dataSource.query(
      `INSERT INTO "users" ("id", "email", "password", "first_name", "last_name", "roles", "is_active", "tenant_id", "created_at", "updated_at")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())`,
      [
        systemAdminId,
        systemAdminEmail,
        hashedPassword,
        'System',
        'Admin',
        Role.SUPER_ADMIN,
        true,
        systemTenantId,
      ],
    );
    console.log('System Admin created.');

    // 2. Login as System Admin (Global)
    const loginResponse = await authService.login({
      id: systemAdminId,
      email: systemAdminEmail,
      roles: [Role.SUPER_ADMIN],
      tenantId: systemTenantId,
    } as any);
    const accessToken = loginResponse.access_token;
    console.log('System Admin logged in. Token obtained.');

    // 3. Create a Target Tenant (Private DB)
    // We'll use the tenantService to create a real tenant with a private DB (or mock it if too complex, but let's try real)
    // Actually, creating a full private DB takes time. Let's just create a tenant record and simulate it being "private"
    // by ensuring we can access it via X-Tenant-ID.
    // Ideally we want to verify we can write to its DB.
    // For simplicity, let's just create another tenant in the shared DB but treat it as the "target".
    // The logic should be the same: context switch happens.

    const targetTenantId = require('crypto').randomUUID();
    await dataSource.query(
      `INSERT INTO "tenants" ("id", "name", "slug", "status", "subscription_tier", "created_at", "updated_at")
       VALUES ($1, $2, $3, $4, $5, NOW(), NOW())`,
      [targetTenantId, 'Target Tenant', `target-${Date.now()}`, 'active', 'premium'],
    );
    console.log('Target Tenant created:', targetTenantId);

    // 4. Attempt to Create a User in Target Tenant using System Admin Token
    // We need an endpoint that requires Auth and creates a user.
    // AuthController.register is public. We need a protected one.
    // Let's assume we have one, or we can use a generic "get profile" to verify auth first.
    // If we can authenticate against the target tenant using System Admin token, we are good.

    // Let's try to hit a protected endpoint on the target tenant.
    // 4. Create a Super Admin in Target Tenant using System Admin Token
    const newAdminEmail = `new-admin-${Date.now()}@example.com`;
    const response = await request(app.getHttpServer())
      .post('/users') // Protected endpoint
      .set('Authorization', `Bearer ${accessToken}`)
      .set('X-Tenant-ID', targetTenantId)
      .send({
        email: newAdminEmail,
        password: 'password123',
        firstName: 'New',
        lastName: 'Admin',
        role: Role.SUPER_ADMIN,
      });

    if (response.status === 201) {
      console.log('Successfully created Super Admin in Target Tenant!');
      console.log('New User:', response.body);

      if (!response.body.roles.includes(Role.SUPER_ADMIN)) {
        throw new Error('Created user does not have SUPER_ADMIN role');
      }
    } else {
      console.error('Failed to create user in Target Tenant:', response.status, response.body);
      throw new Error('Cross-tenant user creation failed');
    }

    // Cleanup
    await dataSource.query(`DELETE FROM "users" WHERE "email" IN ($1, $2)`, [
      systemAdminEmail,
      newAdminEmail,
    ]);
    await dataSource.query(`DELETE FROM "tenants" WHERE "id" IN ($1, $2)`, [
      systemTenantId,
      targetTenantId,
    ]);
    console.log('Cleanup done.');
  } catch (error: unknown) {
    console.error('Verification failed:', error);
    process.exit(1);
  } finally {
    await app.close();
  }
}

bootstrap();
