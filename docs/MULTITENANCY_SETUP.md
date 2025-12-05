# Quick Setup Guide for Multitenancy

Follow these steps to start using the multitenancy system.

## Step 1: Start Your Database

Make sure PostgreSQL is running:

```bash
npm run docker:dev
```

## Step 2: Start Your Application

The application will automatically create the `tenants` table on startup (because `synchronize: true` is enabled in development):

```bash
npm run start:dev
```

Wait for the message: `Nest application successfully started`

## Step 3: Create Your First Tenant

You have two options:

### Option A: Using SQL Directly

Connect to your database and run:

```sql
INSERT INTO tenants (id, name, slug, status, subscription_tier, max_users, created_at, updated_at)
VALUES (
  gen_random_uuid(),
  'My School',
  'my-school',
  'active',
  'premium',
  100,
  NOW(),
  NOW()
)
RETURNING id;
```

Save the returned `id` - you'll need it for API requests!

### Option B: Create a Tenant Controller (Recommended)

Create a simple controller to manage tenants via API:

**File**: `apps/e2e-edu-sistem/src/tenants/tenants.controller.ts`

```typescript
import { Controller, Post, Body, Get, Param } from '@nestjs/common';
import { TenantService, CreateTenantDto } from '@app/common';

@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenantService: TenantService) {}

  @Post()
  async create(@Body() createTenantDto: CreateTenantDto) {
    return this.tenantService.createTenant(createTenantDto);
  }

  @Get()
  async findAll() {
    return this.tenantService.getAllTenants();
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.tenantService.getTenant(id);
  }
}
```

Then create a tenant via API:

```bash
curl -X POST http://localhost:3000/tenants \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "Springfield Elementary",
    "slug": "springfield",
    "subscriptionTier": "premium",
    "maxUsers": 100
  }'
```

## Step 4: Make Tenant-Scoped Requests

Once you have a tenant ID, include it in all API requests:

```bash
# Replace <TENANT_ID> with your actual tenant UUID
curl -H "X-Tenant-ID: <TENANT_ID>" \\
     http://localhost:3000/api/applicants
```

## Step 5: Verify Tenant Isolation

1. Create a second tenant
2. Create some data with Tenant A's ID
3. Query with Tenant B's ID - you should see no data
4. Query with Tenant A's ID - you should see the data

## Important Notes

⚠️ **The tenant interceptor is global** - ALL requests (except tenant creation) must include the `X-Tenant-ID` header, or they will be rejected with `401 Unauthorized`.

💡 **For development**, you might want to:

- Temporarily disable the interceptor for certain routes
- Or create a default tenant and use it for testing

## Troubleshooting

### "Tenant ID is required" error

Add the `X-Tenant-ID` header to your request.

### "Table 'tenants' does not exist"

Make sure you've started the application at least once to create the table.

### "Cannot find module '@app/common'"

Run `npm run build` to compile the libraries.
