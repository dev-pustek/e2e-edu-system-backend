-- Migration: Create Default Tenant and Assign Existing Data
-- This script creates a default tenant and assigns all existing data to it
-- Run this BEFORE making tenant_id non-nullable

-- Step 1: Create a default tenant
INSERT INTO tenants (id, name, slug, status, subscription_tier, max_users, created_at, updated_at)
VALUES (
  gen_random_uuid(),
  'Default Organization',
  'default',
  'active',
  'enterprise',
  1000,
  NOW(),
  NOW()
)
ON CONFLICT (slug) DO NOTHING
RETURNING id;

-- Step 2: Store the default tenant ID in a variable
-- Note: In a real migration, you would capture this ID and use it below
-- For now, you'll need to manually replace <DEFAULT_TENANT_ID> with the actual UUID

-- Step 3: Update all existing records to use the default tenant
-- Replace <DEFAULT_TENANT_ID> with the actual UUID from Step 1

-- Update applicants
UPDATE applicants
SET tenant_id = '<DEFAULT_TENANT_ID>'
WHERE tenant_id IS NULL;

-- Update documents
UPDATE documents
SET tenant_id = '<DEFAULT_TENANT_ID>'
WHERE tenant_id IS NULL;

-- Update payments
UPDATE payments
SET tenant_id = '<DEFAULT_TENANT_ID>'
WHERE tenant_id IS NULL;

-- Update schedules
UPDATE schedules
SET tenant_id = '<DEFAULT_TENANT_ID>'
WHERE tenant_id IS NULL;

-- Update selection_results
UPDATE selection_results
SET tenant_id = '<DEFAULT_TENANT_ID>'
WHERE tenant_id IS NULL;

-- Add more tables as needed

-- Step 4: Make tenant_id non-nullable (after verifying all records have tenant_id)
-- ALTER TABLE applicants ALTER COLUMN tenant_id SET NOT NULL;
-- ALTER TABLE documents ALTER COLUMN tenant_id SET NOT NULL;
-- ALTER TABLE payments ALTER COLUMN tenant_id SET NOT NULL;
-- ALTER TABLE schedules ALTER COLUMN tenant_id SET NOT NULL;
-- ALTER TABLE selection_results ALTER COLUMN tenant_id SET NOT NULL;

-- Step 5: Add indexes on tenant_id for performance
CREATE INDEX IF NOT EXISTS idx_applicants_tenant_id ON applicants(tenant_id);
CREATE INDEX IF NOT EXISTS idx_documents_tenant_id ON documents(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payments_tenant_id ON payments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_schedules_tenant_id ON schedules(tenant_id);
CREATE INDEX IF NOT EXISTS idx_selection_results_tenant_id ON selection_results(tenant_id);

-- Add more indexes as needed
