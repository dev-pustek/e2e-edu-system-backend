# System Admin Guide

This guide details the workflows for System Administrators (Global Admins) in the E2E Education System. It covers authentication, tenant provisioning, and cross-tenant user management.

## 1. System Admin Authentication

System Admins exist in the **Shared Database** and can log in without specifying a tenant context.

### Login

**Endpoint**: `POST /api/v1/auth/login`

**Request Body**:

```json
{
  "email": "sysadmin@example.com",
  "password": "secure_password"
}
```

**Response**:

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR...",
  "user": {
    "id": "...",
    "email": "sysadmin@example.com",
    "roles": ["super_admin"]
  }
}
```

> **Note**: You do **not** need to provide the `X-Tenant-ID` header for System Admin login.

---

## 2. Provisioning a New Tenant

System Admins can create new tenants. These tenants can use either the **Shared Database** or a dedicated **Private Database**.

### Create Tenant

**Endpoint**: `POST /api/v1/tenants`
**Headers**: `Authorization: Bearer <sys_admin_token>`

**Request Body (Hybrid/Private DB)**:

```json
{
  "name": "Elite Academy",
  "slug": "elite-academy",
  "email": "admin@elite.edu",
  "password": "admin_password",
  "subscriptionTier": "premium",
  "isPrivateDb": true
}
```

**Request Body (Shared DB)**:

```json
{
  "name": "Community School",
  "slug": "community-school",
  "email": "admin@community.edu",
  "password": "admin_password",
  "subscriptionTier": "standard",
  "isPrivateDb": false
}
```

**Response**:
Returns the created tenant object, including its `id`. **Save this ID** for the next steps.

---

## 3. Creating a Super Admin for a Specific Tenant

This is the workflow for a System Admin to create a new `super_admin` user _inside_ a specific tenant's database (whether private or shared).

### Workflow

1.  **Log in** as System Admin (see Section 1).
2.  **Identify the Target Tenant ID** (from Section 2 or by querying tenants).
3.  **Create the User** using the protected `/users` endpoint.

### Create Admin User

**Endpoint**: `POST /api/v1/users`
**Headers**:

- `Authorization: Bearer <sys_admin_token>`
- `X-Tenant-ID: <target_tenant_id>` <-- **CRITICAL**: This tells the system _where_ to create the user.

**Request Body**:

```json
{
  "email": "new_super_admin@elite.edu",
  "password": "secure_password_123",
  "firstName": "John",
  "lastName": "Doe",
  "role": "super_admin"
}
```

**How it works**:

- The system authenticates you as a System Admin using your global token (even though you are targeting a specific tenant).
- The `X-Tenant-ID` header switches the database context to the target tenant's private database.
- The user is created in that private database with the `super_admin` role.

---

## 4. Regular User Registration

For reference, this is how regular users (students) register themselves. This endpoint is **public** and **cannot** assign admin roles.

### Register Student

**Endpoint**: `POST /api/v1/auth/register`
**Headers**: `X-Tenant-ID: <target_tenant_id>` (Required to know which school they are joining)

**Request Body**:

```json
{
  "email": "student@elite.edu",
  "password": "student_password",
  "firstName": "Jane",
  "lastName": "Student"
}
```

> **Note**: This will _always_ create a user with the `student` role, regardless of any `role` field sent in the body.

---

## 5. Summary of Headers

| Actor            | Action                  | Authorization Header | X-Tenant-ID Header           |
| :--------------- | :---------------------- | :------------------- | :--------------------------- |
| **System Admin** | **Login**               | No                   | **Optional** (Not needed)    |
| **System Admin** | **Create Tenant**       | **Yes**              | No                           |
| **System Admin** | **Manage Tenant Users** | **Yes**              | **Required** (Target Tenant) |
| **Tenant User**  | **Login**               | No                   | **Required**                 |
| **Tenant User**  | **Access Resources**    | **Yes**              | **Required**                 |
