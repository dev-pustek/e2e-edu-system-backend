# Multitenancy Usage Guide

This guide explains how to use the multitenancy system in your application.

## Overview

The multitenancy system automatically isolates data by tenant using:

- **Tenant Entity**: Stores organization information
- **Tenant Context**: Tracks current tenant per request
- **Tenant Interceptor**: Extracts and validates tenant from requests
- **Tenant-Aware Repository**: Automatically filters queries by tenant

## Quick Start

### 1. Import TenantModule

The `TenantModule` is already imported globally in `CommonModule`, so it's available throughout your application.

### 2. Making Requests with Tenant ID

All API requests must include the tenant ID in the `X-Tenant-ID` header:

```bash
curl -H "X-Tenant-ID: <tenant-uuid>" http://localhost:3000/api/applicants
```

### 3. Creating Entities

All entities that need tenant isolation should extend `BaseEntity`:

```typescript
import { Entity, Column } from 'typeorm';
import { BaseEntity } from '@app/common';

@Entity('students')
export class Student extends BaseEntity {
  @Column()
  name: string;

  @Column()
  email: string;

  // tenantId is automatically inherited from BaseEntity
}
```

### 4. Using the Current Tenant Decorator

Inject the current tenant ID into your controllers:

```typescript
import { Controller, Get } from '@nestjs/common';
import { CurrentTenant } from '@app/common';

@Controller('students')
export class StudentsController {
  @Get()
  findAll(@CurrentTenant() tenantId: string) {
    console.log('Current tenant:', tenantId);
    // Your logic here
  }
}
```

### 5. Using Standard Repositories

Standard TypeORM repositories work as usual, but you need to manually add tenant filtering:

```typescript
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Student } from './student.entity';
import { TenantContextService } from '@app/common';

@Injectable()
export class StudentsService {
  constructor(
    @InjectRepository(Student)
    private readonly studentRepository: Repository<Student>,
    private readonly tenantContext: TenantContextService,
  ) {}

  async findAll(): Promise<Student[]> {
    const tenantId = this.tenantContext.getTenantId();
    return this.studentRepository.find({
      where: { tenantId },
    });
  }

  async create(data: Partial<Student>): Promise<Student> {
    const tenantId = this.tenantContext.getTenantId();
    const student = this.studentRepository.create({
      ...data,
      tenantId,
    });
    return this.studentRepository.save(student);
  }
}
```

## Tenant Management

### Creating a Tenant

```typescript
import { Injectable } from '@nestjs/common';
import { TenantService, CreateTenantDto } from '@app/common';

@Injectable()
export class OnboardingService {
  constructor(private readonly tenantService: TenantService) {}

  async createSchool(data: CreateTenantDto) {
    const tenant = await this.tenantService.createTenant({
      name: 'Springfield Elementary',
      slug: 'springfield-elementary',
      subscriptionTier: 'premium',
      maxUsers: 100,
    });
    return tenant;
  }
}
```

### Getting Tenant Information

```typescript
// Get by ID
const tenant = await tenantService.getTenant(tenantId);

// Get by slug
const tenant = await tenantService.getTenantBySlug('springfield-elementary');

// Get all tenants
const tenants = await tenantService.getAllTenants();
```

### Updating a Tenant

```typescript
await tenantService.updateTenant(tenantId, {
  name: 'Springfield Elementary School',
  maxUsers: 150,
});
```

### Suspending/Activating a Tenant

```typescript
// Suspend
await tenantService.suspendTenant(tenantId);

// Activate
await tenantService.activateTenant(tenantId);
```

## Security Best Practices

1. **Always validate tenant access**: The interceptor automatically validates tenant existence and status
2. **Never trust client-provided tenant IDs for data modification**: Always use the tenant from context
3. **Use the TenantContextService**: Don't manually pass tenant IDs around
4. **Extend BaseEntity**: All tenant-scoped entities must extend `BaseEntity`

## Environment Variables

Optional tenant-related configuration:

```env
# Tenant identification method (header, subdomain, jwt)
TENANT_IDENTIFICATION_METHOD=header

# Default tenant ID for development/testing
DEFAULT_TENANT_ID=<uuid>
```

## Troubleshooting

### "Tenant ID is required" Error

Make sure you're including the `X-Tenant-ID` header in your requests.

### "Tenant context not set" Error

This means the interceptor didn't run. Check that:

1. The request includes the `X-Tenant-ID` header
2. The `TenantModule` is imported in your app module
3. The route is not excluded from interceptors

### Cross-Tenant Data Leakage

If you're seeing data from other tenants:

1. Verify your entity extends `BaseEntity`
2. Check that you're filtering by `tenantId` in custom queries
3. Ensure the `tenantId` column exists in your database table
