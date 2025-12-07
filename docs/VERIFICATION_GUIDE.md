# Verification Guide: Authentication & Hybrid Multi-tenancy

This guide explains how to verify the newly implemented Authentication and Hybrid Multi-tenancy features.

## Prerequisites

- Node.js & npm installed
- PostgreSQL running
- `.env` file configured with database credentials

## 1. Automated Verification

We have created a script to verify the core flows automatically.

Run the following command:

```bash
npx ts-node -r tsconfig-paths/register scripts/test-e2e-flow.ts
```

This script will:

1.  Login as **Super Admin**.
2.  Create a new **Tenant**.
3.  Register a **User** for that Tenant.
4.  Login as the **New User**.
5.  Verify access to protected resources.

## 2. Manual Verification (via curl)

You can also verify the endpoints manually using `curl`.

### Step 1: Login as Super Admin

```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "superadmin@example.com", "password": "password123"}'
```

**Expected Output**: JSON response containing `access_token` and `user` object.

### Step 2: Create a New Tenant

Replace `<TOKEN>` with the access token from Step 1.

```bash
curl -X POST http://localhost:3000/api/v1/tenants \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Demo Tenant",
    "slug": "demo-tenant",
    "status": "active",
    "subscriptionTier": "free"
  }'
```

**Expected Output**: JSON response with the created tenant details (note the `id`).

### Step 3: Register a User for the Tenant

Replace `<TENANT_ID>` with the ID from Step 2.

```bash
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@demo.com",
    "password": "password123",
    "firstName": "Demo",
    "lastName": "User",
    "tenantId": "<TENANT_ID>"
  }'
```

**Expected Output**: JSON response with `access_token` for the new user.

### Step 4: Verify Protected Access

Replace `<USER_TOKEN>` with the token from Step 3 and `<TENANT_ID>` with the tenant ID.

```bash
curl -X GET http://localhost:3000/api/v1/tenants/<TENANT_ID> \
  -H "Authorization: Bearer <USER_TOKEN>" \
  -H "X-Tenant-ID: <TENANT_ID>"
```

**Expected Output**: JSON response with the tenant details.

## 3. Verifying Hybrid Multi-tenancy (Private DB)

To verify the private database connection logic, we use a specialized script that simulates a tenant with a private DB configuration.

```bash
npx ts-node -r tsconfig-paths/register scripts/verify-hybrid-tenant.ts
```

_(Note: You may need to restore this script if it was deleted, or check the `walkthrough.md` for previous results)_

## Troubleshooting

- **401 Unauthorized**: Check if your token is valid and included in the `Authorization: Bearer <TOKEN>` header.
- **403 Forbidden**: Check if the user has the correct role (e.g., Super Admin for creating tenants).
- **Connection Refused**: Ensure your database is running and credentials in `.env` are correct.
