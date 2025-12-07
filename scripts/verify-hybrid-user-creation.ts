import { NestFactory } from '@nestjs/core';
import { TenantService } from '@app/common/tenant/tenant.service';
import { AuthService } from '@app/identity/auth/auth.service';
import { TenantStatus } from '@app/common/tenant/enums/tenant-status.enum';
import { SubscriptionTier } from '@app/common/tenant/enums/subscription-tier.enum';
import { DataSource } from 'typeorm';
import { TenantContextService } from '@app/common/tenant/tenant-context.service';
import { Role } from '@app/common/enums/role.enum';
import { AppModule } from '../apps/e2e-edu-sistem/src/app.module';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const tenantService = app.get(TenantService);
  const authService = app.get(AuthService);
  const dataSource = app.get(DataSource);
  const tenantContextService = app.get(TenantContextService);

  const slug = `hybrid-user-test-${Date.now()}`;
  const createDto: any = {
    name: 'Hybrid User Test Tenant',
    slug: slug,
    status: TenantStatus.ACTIVE,
    subscriptionTier: SubscriptionTier.PREMIUM,
    isPrivateDb: true,
  };

  console.log(`Creating hybrid tenant with slug: ${slug}...`);

  try {
    // 1. Create Hybrid Tenant
    const tenant = await tenantService.createTenant(createDto);
    console.log('Tenant created successfully:', tenant.id);

    // 2. Simulate Request Context (Set Tenant ID)
    // This is crucial because AuthService uses UserRepository which uses TenantAwareRepository
    // which relies on TenantContextService to know which DB to use.
    tenantContextService.setTenant(tenant);
    console.log(`Tenant Context set to: ${tenant.id}`);

    // 3. Register User
    const email = `user@${slug}.com`;
    const password = 'password123';
    console.log(`Registering user: ${email}...`);

    const registerResult = await authService.register({
      email,
      password,
      firstName: 'Hybrid',
      lastName: 'User',
      tenantId: tenant.id,
      role: Role.TENANT_ADMIN,
    });

    console.log('User registered successfully:', registerResult.user.id);

    // 4. Verify User is in PRIVATE DB
    console.log('Verifying user in PRIVATE database...');

    const { DataSource: TypeOrmDataSource } = require('typeorm');
    const privateDs = new TypeOrmDataSource({
      type: 'postgres',
      host: tenant.dbConfig.host,
      port: tenant.dbConfig.port,
      username: tenant.dbConfig.username,
      password: tenant.dbConfig.password,
      database: tenant.dbConfig.database,
    });

    await privateDs.initialize();
    const usersInPrivate = await privateDs.query(`SELECT * FROM "users" WHERE email = '${email}'`);
    await privateDs.destroy();

    if (usersInPrivate.length === 0) {
      throw new Error('User NOT found in private database!');
    }
    console.log('User found in private database!');

    // 5. Verify User is NOT in SHARED DB
    console.log('Verifying user is NOT in SHARED database...');
    const usersInShared = await dataSource.query(`SELECT * FROM "users" WHERE email = '${email}'`);

    if (usersInShared.length > 0) {
      throw new Error('User FOUND in shared database! This is wrong.');
    }
    console.log('User NOT found in shared database (Correct).');

    // Cleanup
    console.log('Cleaning up...');
    await tenantService.deleteTenant(tenant.id);

    // Drop the database
    const dbName = tenant.dbConfig.database;

    // Force close other connections to the database
    await dataSource.query(`
      SELECT pg_terminate_backend(pg_stat_activity.pid)
      FROM pg_stat_activity
      WHERE pg_stat_activity.datname = '${dbName}'
      AND pid <> pg_backend_pid();
    `);

    await dataSource.query(`DROP DATABASE "${dbName}"`);
    console.log(`Database ${dbName} dropped.`);

    // Drop the user
    const dbUser = tenant.dbConfig.username;
    await dataSource.query(`DROP USER "${dbUser}"`);
    console.log(`User ${dbUser} dropped.`);
  } catch (error: unknown) {
    console.error('Verification failed:', error);
    process.exit(1);
  }

  await app.close();
}

bootstrap();
