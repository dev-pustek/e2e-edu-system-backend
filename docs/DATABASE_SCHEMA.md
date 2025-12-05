# Database Schema Documentation

## Overview

This document describes the current database schema for the E2E Education System. The system uses PostgreSQL with TypeORM and implements multitenancy for data isolation.

## Database Configuration

- **Database**: PostgreSQL
- **Database Name**: `edudb`
- **Port**: 5432
- **ORM**: TypeORM
- **Multitenancy**: Shared database with tenant_id column

---

## Core Tables

### 1. Tenants Table

**Table Name**: `tenants`

Stores organization/school information for multitenancy.

| Column              | Type         | Constraints               | Description                                           |
| ------------------- | ------------ | ------------------------- | ----------------------------------------------------- |
| `id`                | UUID         | PRIMARY KEY               | Unique tenant identifier                              |
| `name`              | VARCHAR(255) | NOT NULL                  | Organization name                                     |
| `slug`              | VARCHAR(100) | UNIQUE, NOT NULL, INDEXED | URL-friendly identifier                               |
| `domain`            | VARCHAR(255) | NULLABLE                  | Custom domain (optional)                              |
| `status`            | ENUM         | NOT NULL, DEFAULT 'trial' | Tenant status (active, suspended, trial, inactive)    |
| `subscription_tier` | ENUM         | NOT NULL, DEFAULT 'free'  | Subscription level (free, basic, premium, enterprise) |
| `max_users`         | INTEGER      | NOT NULL, DEFAULT 10      | Maximum allowed users                                 |
| `settings`          | JSONB        | NULLABLE                  | Tenant-specific configuration                         |
| `created_at`        | TIMESTAMP    | NOT NULL                  | Creation timestamp                                    |
| `updated_at`        | TIMESTAMP    | NOT NULL                  | Last update timestamp                                 |
| `deleted_at`        | TIMESTAMP    | NULLABLE                  | Soft delete timestamp                                 |

**Indexes**:

- Primary key on `id`
- Unique index on `slug`

**Enums**:

- `TenantStatus`: 'active', 'suspended', 'trial', 'inactive'
- `SubscriptionTier`: 'free', 'basic', 'premium', 'enterprise'

---

## Base Entity Fields

All tenant-scoped tables inherit these fields from `BaseEntity`:

| Column       | Type      | Constraints                        | Description                      |
| ------------ | --------- | ---------------------------------- | -------------------------------- |
| `id`         | UUID      | PRIMARY KEY                        | Unique record identifier         |
| `tenant_id`  | UUID      | NOT NULL, INDEXED, FK → tenants.id | Tenant isolation key             |
| `created_at` | TIMESTAMP | NOT NULL                           | Creation timestamp               |
| `updated_at` | TIMESTAMP | NOT NULL                           | Last update timestamp            |
| `created_by` | UUID      | NULLABLE                           | User who created the record      |
| `updated_by` | UUID      | NULLABLE                           | User who last updated the record |

---

## Admission Module Tables

Currently, the admission module has entity files defined but they are empty. Based on the file structure, these tables are planned:

### 2. Applicants Table (Planned)

**Table Name**: `applicants`

**Status**: 🔴 Not yet implemented (entity file is empty)

**Expected Fields**:

- Inherits from `BaseEntity` (id, tenant_id, timestamps, audit fields)
- Applicant personal information
- Application status
- Contact details

### 3. Documents Table (Planned)

**Table Name**: `documents`

**Status**: 🔴 Not yet implemented (entity file is empty)

**Expected Fields**:

- Inherits from `BaseEntity`
- Document type
- File path/URL
- Upload status
- Relationship to applicant

### 4. Payments Table (Planned)

**Table Name**: `payments`

**Status**: 🔴 Not yet implemented (entity file is empty)

**Expected Fields**:

- Inherits from `BaseEntity`
- Payment amount
- Payment status
- Payment method
- Transaction reference
- Relationship to applicant

### 5. Schedules Table (Planned)

**Table Name**: `schedules`

**Status**: 🔴 Not yet implemented (entity file is empty)

**Expected Fields**:

- Inherits from `BaseEntity`
- Schedule type (exam, interview, etc.)
- Date and time
- Location
- Capacity

### 6. Selection Results Table (Planned)

**Table Name**: `selection_results`

**Status**: 🔴 Not yet implemented (entity file is empty)

**Expected Fields**:

- Inherits from `BaseEntity`
- Applicant reference
- Selection status
- Score/ranking
- Notes

---

## Current Schema Status

### ✅ Implemented Tables

1. **tenants** - Fully implemented with all fields and constraints

### 🔴 Planned Tables (Empty Entities)

2. **applicants** - Entity file exists but empty
3. **documents** - Entity file exists but empty
4. **payments** - Entity file exists but empty
5. **schedules** - Entity file exists but empty
6. **selection_results** - Entity file exists but empty

---

## Multitenancy Implementation

### Tenant Isolation Strategy

**Approach**: Shared Database, Shared Schema with Row-Level Security (optional)

**How it works**:

1. All tenant-scoped tables have a `tenant_id` column
2. Every request must include `X-Tenant-ID` header
3. Tenant interceptor validates and sets tenant context
4. Repositories automatically filter queries by `tenant_id`
5. Optional: PostgreSQL Row-Level Security for database-level enforcement

### Foreign Key Relationships

All tenant-scoped tables should have:

```sql
FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
```

### Indexes for Performance

Every tenant-scoped table should have:

```sql
CREATE INDEX idx_<table_name>_tenant_id ON <table_name>(tenant_id);
```

---

## Database Diagram (Current State)

```
┌─────────────────────────────────────┐
│           tenants                   │
├─────────────────────────────────────┤
│ id (PK)                    UUID     │
│ name                       VARCHAR  │
│ slug (UNIQUE)              VARCHAR  │
│ domain                     VARCHAR  │
│ status                     ENUM     │
│ subscription_tier          ENUM     │
│ max_users                  INTEGER  │
│ settings                   JSONB    │
│ created_at                 TIMESTAMP│
│ updated_at                 TIMESTAMP│
│ deleted_at                 TIMESTAMP│
└─────────────────────────────────────┘
         │
         │ (Referenced by tenant_id in all tables below)
         │
         ├─────────────────────────────────┐
         │                                 │
         ▼                                 ▼
┌──────────────────┐            ┌──────────────────┐
│   applicants     │            │    documents     │
│   (PLANNED)      │            │    (PLANNED)     │
└──────────────────┘            └──────────────────┘
         │
         ├─────────────────────────────────┐
         │                                 │
         ▼                                 ▼
┌──────────────────┐            ┌──────────────────┐
│    payments      │            │    schedules     │
│    (PLANNED)     │            │    (PLANNED)     │
└──────────────────┘            └──────────────────┘
         │
         ▼
┌──────────────────┐
│ selection_results│
│    (PLANNED)     │
└──────────────────┘
```

---

## SQL to View Current Schema

Once your database is running, you can inspect the schema with:

```sql
-- List all tables
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public';

-- View tenants table structure
\d tenants

-- Check indexes
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'tenants';

-- View all columns for a table
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_name = 'tenants'
ORDER BY ordinal_position;
```

---

## Next Steps

To populate your database schema:

1. **Start the database**:

   ```bash
   npm run docker:dev
   ```

2. **Start the application** (creates tables automatically):

   ```bash
   npm run start:dev
   ```

3. **Implement the empty entities** in `libs/admission/src/entities/`

4. **Run migrations** (if needed):
   ```bash
   psql -U postgres -d edudb -f libs/common/src/database/migrations/assign-default-tenant.sql
   ```

---

## Notes

- **TypeORM Synchronize**: Currently enabled in development (`synchronize: true`), which automatically creates/updates tables based on entities
- **Production**: Disable `synchronize` and use proper migrations
- **Tenant Isolation**: All queries are automatically filtered by `tenant_id` when using the tenant-aware repository
- **Soft Deletes**: The `tenants` table supports soft deletes via `deleted_at` column
