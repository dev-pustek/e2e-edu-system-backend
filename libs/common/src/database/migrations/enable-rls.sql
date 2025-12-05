-- Migration: Enable Row-Level Security for Multi-Tenancy
-- This script enables RLS on all tenant-scoped tables
-- Run this after creating your tables

-- Enable Row-Level Security on tenant-scoped tables
-- Add more tables as you create them

-- Example for applicants table
ALTER TABLE IF EXISTS applicants ENABLE ROW LEVEL SECURITY;

CREATE POLICY IF NOT EXISTS tenant_isolation_policy ON applicants
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid);

-- Example for documents table
ALTER TABLE IF EXISTS documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY IF NOT EXISTS tenant_isolation_policy ON documents
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid);

-- Example for payments table
ALTER TABLE IF EXISTS payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY IF NOT EXISTS tenant_isolation_policy ON payments
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid);

-- Example for schedules table
ALTER TABLE IF EXISTS schedules ENABLE ROW LEVEL SECURITY;

CREATE POLICY IF NOT EXISTS tenant_isolation_policy ON schedules
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid);

-- Example for selection_results table
ALTER TABLE IF EXISTS selection_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY IF NOT EXISTS tenant_isolation_policy ON selection_results
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid);

-- Add more tables as needed following this pattern:
-- ALTER TABLE IF EXISTS <table_name> ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY IF NOT EXISTS tenant_isolation_policy ON <table_name>
--   USING (tenant_id = current_setting('app.current_tenant', true)::uuid);

-- Note: The tenants table itself should NOT have RLS enabled
-- as it needs to be accessible for tenant validation

-- To set the current tenant in a session:
-- SET app.current_tenant = '<tenant-uuid>';

-- To test RLS:
-- 1. SET app.current_tenant = '<tenant-a-uuid>';
-- 2. SELECT * FROM applicants; -- Should only show Tenant A's data
-- 3. SET app.current_tenant = '<tenant-b-uuid>';
-- 4. SELECT * FROM applicants; -- Should only show Tenant B's data
