# Database Migrations for Multitenancy

This directory contains SQL migration scripts for setting up multitenancy.

## Migration Order

Run these migrations in the following order:

### 1. Create Tenants Table

First, ensure the `tenants` table is created by running your application with `synchronize: true` or by creating a TypeORM migration:

```bash
npm run build
# The tenants table will be created automatically
```

### 2. Assign Default Tenant (if you have existing data)

If you have existing data in your database, run this migration to assign all records to a default tenant:

```bash
psql -U postgres -d edudb -f libs/common/src/database/migrations/assign-default-tenant.sql
```

**Important**: After running this script, you need to:

1. Note the UUID of the default tenant created
2. Replace `<DEFAULT_TENANT_ID>` in the script with the actual UUID
3. Run the script again to update all records

### 3. Enable Row-Level Security (Optional but Recommended)

Enable PostgreSQL Row-Level Security for additional database-level protection:

```bash
psql -U postgres -d edudb -f libs/common/src/database/migrations/enable-rls.sql
```

## Manual Migration Steps

### Creating a Default Tenant Manually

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
);
```

### Checking Tenant Data

```sql
-- View all tenants
SELECT id, name, slug, status FROM tenants;

-- Count records per tenant
SELECT tenant_id, COUNT(*)
FROM applicants
GROUP BY tenant_id;
```

### Testing Tenant Isolation

```sql
-- Set current tenant
SET app.current_tenant = '<tenant-uuid>';

-- Query data (should only show current tenant's data if RLS is enabled)
SELECT * FROM applicants;
```

## Troubleshooting

### "column tenant_id does not exist"

Make sure your entities extend `BaseEntity` and run the application to create/update tables.

### "null value in column tenant_id violates not-null constraint"

Run the `assign-default-tenant.sql` migration first to assign existing data to a tenant.

### RLS Policies Not Working

1. Verify RLS is enabled: `SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public';`
2. Check policies exist: `SELECT * FROM pg_policies;`
3. Ensure you've set the session variable: `SET app.current_tenant = '<uuid>';`
