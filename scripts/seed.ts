import * as path from 'path';
import { config } from 'dotenv';
import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';
import { Tenant } from '../libs/common/src/database/entities/tenant.entity';
import { User } from '../libs/identity/src/entities/user.entity';
import { Role } from '../libs/common/src/enums/role.enum';
import { TenantStatus } from '../libs/common/src/tenant/enums/tenant-status.enum';
import { SubscriptionTier } from '../libs/common/src/tenant/enums/subscription-tier.enum';

config({ path: path.join(__dirname, '../.env') });

console.log('DB Host:', process.env.DATABASE_HOST);
console.log('DB Port:', process.env.DATABASE_PORT);
console.log('DB User:', process.env.DATABASE_USERNAME);
console.log('DB Name:', process.env.DATABASE_NAME);

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.DATABASE_HOST,
  port: parseInt(process.env.DATABASE_PORT || '5432'),
  username: process.env.DATABASE_USER || process.env.DATABASE_USERNAME,
  password: process.env.DATABASE_PASSWORD,
  database: process.env.DATABASE_NAME,
  entities: [Tenant, User],
  synchronize: false,
});

async function seed() {
  await dataSource.initialize();
  console.log('Database connected');

  const tenantRepo = dataSource.getRepository(Tenant);
  const userRepo = dataSource.getRepository(User);

  // 1. Create Master Tenant
  let masterTenant = await tenantRepo.findOneBy({ slug: 'master' });
  if (!masterTenant) {
    masterTenant = tenantRepo.create({
      name: 'Master Tenant',
      slug: 'master',
      domain: 'master.local',
      status: TenantStatus.ACTIVE,
      subscriptionTier: SubscriptionTier.ENTERPRISE,
    });
    await tenantRepo.save(masterTenant);
    console.log('Master Tenant created:', masterTenant.id);
  } else {
    console.log('Master Tenant already exists:', masterTenant.id);
  }

  // 2. Create Super Admin
  const email = 'superadmin@example.com';
  let superAdmin = await userRepo.findOneBy({ email });

  if (!superAdmin) {
    superAdmin = userRepo.create({
      email,
      password: 'password123', // Entity will hash this
      firstName: 'Super',
      lastName: 'Admin',
      roles: [Role.SUPER_ADMIN],
      isActive: true,
      tenantId: masterTenant.id,
    });
    await userRepo.save(superAdmin);
    console.log('Super Admin created');
  } else {
    // Update password if exists (to fix double hashing issue)
    const salt = await bcrypt.genSalt();
    superAdmin.password = await bcrypt.hash('password123', salt);
    await userRepo.save(superAdmin);
    console.log('Super Admin password updated');
  }

  console.log('Email:', email);
  console.log('Password: password123');

  await dataSource.destroy();
}

seed().catch(err => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
