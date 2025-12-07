import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request = require('supertest');
import { AppModule } from '../apps/e2e-edu-sistem/src/app.module';
import { CreateTenantDto } from '../libs/common/src/tenant/dto/create-tenant.dto';
import { RegisterDto } from '../libs/identity/src/auth/dto/auth.dto';
import { TenantStatus } from '../libs/common/src/tenant/enums/tenant-status.enum';
import { SubscriptionTier } from '../libs/common/src/tenant/enums/subscription-tier.enum';

async function runE2ETest() {
  console.log('Starting E2E Verification Flow...');

  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app: INestApplication = moduleFixture.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ transform: true }));
  await app.init();

  const httpServer = app.getHttpServer();

  // 1. Login as Super Admin
  console.log('\n1. Logging in as Super Admin...');
  const loginResponse = await request(httpServer).post('/auth/login').send({
    email: 'superadmin@example.com',
    password: 'password123',
  });

  if (loginResponse.status !== 201) {
    console.error('Login Failed:', loginResponse.body);
    process.exit(1);
  }

  const superAdminToken = loginResponse.body.access_token;
  console.log('✅ Super Admin Logged In');

  // 2. Create a New Tenant
  console.log('\n2. Creating New Tenant...');
  const createTenantDto: CreateTenantDto = {
    name: 'E2E Test Tenant',
    slug: `e2e-test-${Date.now()}`,
    status: TenantStatus.ACTIVE,
    subscriptionTier: SubscriptionTier.FREE,
  };

  const createTenantResponse = await request(httpServer)
    .post('/tenants')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send(createTenantDto);

  if (createTenantResponse.status !== 201) {
    console.error('Create Tenant Failed:', createTenantResponse.body);
    process.exit(1);
  }

  const tenantId = createTenantResponse.body.id;
  console.log(`✅ Tenant Created: ${createTenantResponse.body.name} (${tenantId})`);

  // 3. Register a User for the Tenant
  console.log('\n3. Registering User for Tenant...');
  const registerDto: RegisterDto = {
    email: `user-${Date.now()}@test.com`,
    password: 'password123',
    firstName: 'Test',
    lastName: 'User',
    tenantId: tenantId,
    role: 'tenant_admin' as any, // Cast to any to avoid import issues in script
  };

  const registerResponse = await request(httpServer).post('/auth/register').send(registerDto);

  if (registerResponse.status !== 201) {
    console.error('Registration Failed:', registerResponse.body);
    process.exit(1);
  }

  const userToken = registerResponse.body.access_token;
  console.log('✅ User Registered & Logged In');

  // 4. Verify Access to Protected Route
  console.log('\n4. Verifying Protected Access...');
  const getTenantResponse = await request(httpServer)
    .get(`/tenants/${tenantId}`)
    .set('Authorization', `Bearer ${userToken}`)
    .set('X-Tenant-ID', tenantId);

  if (getTenantResponse.status !== 200) {
    console.error('Access Verification Failed:', getTenantResponse.body);
    process.exit(1);
  }

  console.log('✅ Protected Route Accessed Successfully');
  console.log('Tenant Details:', getTenantResponse.body.name);

  console.log('\n🎉 E2E Verification Passed!');
  await app.close();
}

runE2ETest().catch(err => {
  console.error(err);
  process.exit(1);
});
