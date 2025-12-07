# Multi-Tenant Login Guide

## Overview

Your system supports **3 different login scenarios**:

1. **System Administrator** - Login without tenant context
2. **Tenant User (Shared DB)** - Login with tenant context, user in shared database
3. **Tenant User (Private DB)** - Login with tenant context, user in private database

---

## Login Scenarios

### 1️⃣ System Administrator Login

**Who**: Super Admin users  
**Database**: Shared database  
**X-Tenant-ID Header**: ❌ NOT required (will fail if provided)

**Example**:

```bash
POST /api/v1/auth/login
Headers:
  Content-Type: application/json
Body:
  {
    "email": "admin@system.com",
    "password": "Admin@123456"
  }
```

**How it works**:

- `TenantInterceptor` sees no `X-Tenant-ID` header
- `@OptionalTenantCheck()` decorator allows request to proceed
- `AuthService.validateUser()` catches "Tenant context not set" error
- Falls back to `findSystemAdminByEmail()` in shared database
- Only succeeds if user has `SUPER_ADMIN` role

---

### 2️⃣ Tenant User Login (Shared Database)

**Who**: Users in shared database (e.g., free tier tenants)  
**Database**: Shared database (filtered by `tenantId`)  
**X-Tenant-ID Header**: ✅ REQUIRED

**Example**:

```bash
POST /api/v1/auth/login
Headers:
  Content-Type: application/json
  X-Tenant-ID: abc-123-tenant-uuid
Body:
  {
    "email": "teacher@school.com",
    "password": "password123"
  }
```

**How it works**:

- `TenantInterceptor` extracts `X-Tenant-ID` from header
- Fetches tenant from database
- Sets tenant context using `AsyncLocalStorage`
- `AuthService.validateUser()` queries shared database
- `TenantAwareRepository` automatically filters by `tenantId`
- User found and authenticated

---

### 3️⃣ Tenant User Login (Private Database)

**Who**: Users in private database (e.g., premium tenants)  
**Database**: Private tenant database (e.g., `tenant_elite_school`)  
**X-Tenant-ID Header**: ✅ REQUIRED

**Example**:

```bash
POST /api/v1/auth/login
Headers:
  Content-Type: application/json
  X-Tenant-ID: def-456-tenant-uuid
Body:
  {
    "email": "admin@elite.edu",
    "password": "secure_password_123"
  }
```

**How it works**:

- `TenantInterceptor` extracts `X-Tenant-ID` from header
- Fetches tenant (includes `dbConfig` for private DB)
- Sets tenant context using `AsyncLocalStorage` with `defer()`
- `AuthService.validateUser()` queries private database
- `TenantConnectionService` returns private database connection
- `TenantAwareRepository` queries the private database
- User found and authenticated

---

## How to Determine Tenant ID

Users don't need to know their tenant UUID. The frontend can discover it:

### Method 1: Tenant Lookup by Slug

```bash
GET /api/v1/tenants/lookup?slug=my-school
Response:
{
  "id": "abc-123-uuid",
  "name": "My School",
  "slug": "my-school",
  ...
}
```

### Method 2: Subdomain Detection

```javascript
// Frontend extracts subdomain
const subdomain = window.location.hostname.split('.')[0]; // "my-school"

// Lookup tenant
const tenant = await fetch(`/api/v1/tenants/lookup?slug=${subdomain}`);
```

### Method 3: Custom Domain

```bash
GET /api/v1/tenants/lookup?domain=school.edu
```

---

## Creating Users

### For System Admin:

```bash
POST /api/v1/users
Headers:
  Authorization: Bearer <super-admin-token>
Body:
  {
    // No tenantId = creates in shared DB
    "email": "admin@system.com",
    "password": "password",
    "role": "SUPER_ADMIN"
  }
```

### For Tenant Users (Shared or Private DB):

```bash
POST /api/v1/users
Headers:
  Authorization: Bearer <admin-token>
Body:
  {
    "tenantId": "tenant-uuid",  // Determines which DB
    "email": "user@school.com",
    "password": "password",
    "role": "TEACHER"
  }
```

The system automatically:

- Fetches the tenant
- Checks if tenant has `dbConfig` (private DB)
- Creates user in correct database
- Hashes password before saving

---

## Architecture Summary

```
┌─────────────────────────────────────────────────────────────┐
│                     Login Request                            │
│  POST /api/v1/auth/login                                    │
│  Headers: X-Tenant-ID (optional for Super Admin)           │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                  TenantInterceptor                          │
│  - Checks for X-Tenant-ID header                           │
│  - Fetches Tenant (with dbConfig if private)               │
│  - Sets AsyncLocalStorage context using defer()            │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                   LocalAuthGuard                            │
│  - Calls AuthService.validateUser()                        │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│              AuthService.validateUser()                     │
│  - Uses UserRepository (TenantAwareRepository)             │
│  - Fallback to findSystemAdminByEmail() if no context      │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│              TenantAwareRepository                          │
│  - Gets tenant from TenantContextService                   │
│  - Calls TenantConnectionService.getTenantConnection()     │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│           TenantConnectionService                           │
│  if (tenant.dbConfig) {                                    │
│    return privateConnection  // Private DB                 │
│  } else {                                                   │
│    return sharedConnection   // Shared DB                  │
│  }                                                          │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                  Database Query                             │
│  SELECT * FROM users WHERE email = ? AND tenant_id = ?     │
│  (in correct database: shared or private)                  │
└─────────────────────────────────────────────────────────────┘
```

---

## Troubleshooting

### "Unauthorized" Error

**For System Admin**:

- ❌ Don't send `X-Tenant-ID` header
- ✅ User must have `SUPER_ADMIN` role
- ✅ User must exist in shared database

**For Tenant Users**:

- ✅ Must send `X-Tenant-ID` header
- ✅ Password must be properly hashed in database
- ✅ User must exist in correct database (shared or private)
- ✅ Tenant must be ACTIVE or TRIAL status

### Debug Tools

```bash
# Check if user exists and which database
npx ts-node -r tsconfig-paths/register scripts/debug-login.ts <email> <tenant-id>

# Reset password (fixes unhashed passwords)
npx ts-node -r tsconfig-paths/register scripts/reset-password.ts <email> <password> <tenant-id>

# Create Super Admin
npx ts-node -r tsconfig-paths/register scripts/create-super-admin.ts

# Create Tenant + Tenant Admin
npx ts-node -r tsconfig-paths/register scripts/create-tenant-admin.ts
```

---

## Key Files

- **TenantInterceptor**: `libs/common/src/tenant/tenant.interceptor.ts`
- **AuthService**: `libs/identity/src/auth/auth.service.ts`
- **TenantAwareRepository**: `libs/common/src/database/tenant-aware.repository.ts`
- **TenantConnectionService**: `libs/common/src/database/tenant-connection.service.ts`
- **TenantContextService**: `libs/common/src/tenant/tenant-context.service.ts`
