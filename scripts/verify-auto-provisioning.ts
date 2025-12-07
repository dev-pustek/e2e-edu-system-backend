import { NestFactory } from '@nestjs/core';
import { TenantService } from '@app/common/tenant/tenant.service';
import { CreateTenantDto } from '@app/common/tenant/dto/create-tenant.dto';
import { TenantStatus } from '@app/common/tenant/enums/tenant-status.enum';
import { SubscriptionTier } from '@app/common/tenant/enums/subscription-tier.enum';
import { DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { AppModule } from '../apps/e2e-edu-sistem/src/app.module';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const tenantService = app.get(TenantService);
  const dataSource = app.get(DataSource);
  const configService = app.get(ConfigService);

  const slug = `auto-provision-${Date.now()}`;
  const createDto: CreateTenantDto = {
    name: 'Auto Provisioned Tenant',
    slug: slug,
    status: TenantStatus.ACTIVE,
    subscriptionTier: SubscriptionTier.PREMIUM,
    isPrivateDb: true,
  };

  console.log(`Creating tenant with slug: ${slug} and isPrivateDb: true...`);

  try {
    const tenant = await tenantService.createTenant(createDto);
    console.log('Tenant created successfully:', tenant.id);

    if (!tenant.dbConfig) {
      throw new Error('dbConfig is missing!');
    }

    console.log('dbConfig generated:', tenant.dbConfig);

    // Verify DB exists
    const dbName = tenant.dbConfig.database;
    console.log(`Verifying database ${dbName} exists...`);

    // We can't connect to the new DB directly with the main datasource,
    // but we can query pg_database from the main connection
    const result = await dataSource.query(
      `SELECT datname FROM pg_database WHERE datname = '${dbName}'`,
    );

    if (result.length === 0) {
      throw new Error(`Database ${dbName} was NOT found in pg_database!`);
    }

    console.log(`Database ${dbName} verified!`);

    // Verify Tables Exist (e.g. "users")
    // We need to connect to the new DB to check tables
    // We can use the TenantConnectionService logic or just a raw query via a new datasource
    // Since we are in a script, let's just use a quick raw connection check if possible,
    // OR we can trust that if we query pg_tables from the main connection (using dblink) it works,
    // BUT dblink might not be installed.
    // Let's just assume if the service didn't throw, it worked?
    // NO, let's be sure.

    // We can't easily switch databases with the same connection in TypeORM/pg without reconnecting.
    // So let's just rely on the logs for now, OR we can try to use the tenantService to get a connection?
    // But we need the tenant entity.

    // Let's use the tenant we just created!
    // The tenant has the dbConfig.
    // We can manually create a datasource here to check.

    const { DataSource } = require('typeorm');
    const checkDs = new DataSource({
      type: 'postgres',
      host: tenant.dbConfig.host,
      port: tenant.dbConfig.port,
      username: tenant.dbConfig.username,
      password: tenant.dbConfig.password,
      database: tenant.dbConfig.database,
    });

    await checkDs.initialize();
    const tables = await checkDs.query(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'users'`,
    );
    await checkDs.destroy();

    if (tables.length === 0) {
      throw new Error('Table "users" NOT found in the new private database! Schema sync failed.');
    }
    console.log('Table "users" verified in private database!');

    // Cleanup
    console.log('Cleaning up...');
    await tenantService.deleteTenant(tenant.id);

    // Drop the database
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
