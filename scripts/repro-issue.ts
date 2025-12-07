import { NestFactory } from '@nestjs/core';
import { TenantService } from '@app/common/tenant/tenant.service';
import { TenantConnectionService } from '@app/common/database/tenant-connection.service';
import { DataSource } from 'typeorm';
import { AppModule } from '../apps/e2e-edu-sistem/src/app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.init();

  const tenantService = app.get(TenantService);
  const tenantConnectionService = app.get(TenantConnectionService);
  const defaultDataSource = app.get(DataSource);

  // 1. Create a private tenant
  const slug = `debug-tenant-${Date.now()}`;
  console.log(`Creating private tenant: ${slug}`);

  const tenant = await tenantService.createTenant({
    name: 'Debug Tenant',
    slug: slug,
    email: `admin@${slug}.com`,
    password: 'password',
    subscriptionTier: 'premium', // assuming enum value
    isPrivateDb: true,
  } as any);

  console.log('Tenant created:', tenant.id);
  console.log('Tenant dbConfig:', tenant.dbConfig);

  // 2. Fetch tenant again to see if dbConfig is loaded
  const fetchedTenant = await tenantService.getTenant(tenant.id);
  console.log('Fetched Tenant dbConfig:', fetchedTenant.dbConfig);

  // 3. Check connection
  const connection = await tenantConnectionService.getTenantConnection(fetchedTenant);
  const isShared = connection === defaultDataSource;
  console.log('Is Shared Connection:', isShared);

  if (isShared) {
    console.error('ERROR: Private tenant is using SHARED connection!');
  } else {
    console.log('SUCCESS: Private tenant is using PRIVATE connection.');
  }

  // Cleanup
  await defaultDataSource.query(`DELETE FROM tenants WHERE id = '${tenant.id}'`);
  // Note: We are not dropping the private DB here to keep it simple, but in real test we should.

  await app.close();
}

bootstrap();
