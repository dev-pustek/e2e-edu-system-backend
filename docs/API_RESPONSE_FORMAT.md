# Standardized API Response Format

## Usage Examples

### 1. Automatic Response Transformation (Recommended)

The `ResponseTransformInterceptor` automatically transforms all responses.

**Enable globally in your main app:**

```typescript
// apps/e2e-edu-sistem/src/main.ts
import { ResponseTransformInterceptor } from '@app/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Apply response transform interceptor globally
  app.useGlobalInterceptors(new ResponseTransformInterceptor());

  await app.listen(3000);
}
```

**Your controller stays simple:**

```typescript
@Get()
async findAll() {
  return this.service.findAll(); // Returns raw data
}
// Automatically transformed to:
// {
//   "success": true,
//   "message": "Data retrieved successfully",
//   "data": [...],
//   "meta": { "timestamp": "...", "path": "/api/..." }
// }
```

---

### 2. Manual Response Creation

Use `ResponseHelper` when you need custom messages:

```typescript
import { ResponseHelper } from '@app/common';

@Post()
async create(@Body() dto: CreateDto) {
  const result = await this.service.create(dto);
  return ResponseHelper.success(result, 'Tenant created successfully');
}

@Get()
async findAll(@Query() query: QueryDto) {
  const { data, meta } = await this.service.findAll(query);
  return ResponseHelper.paginated(data, {
    page: meta.page,
    limit: meta.limit,
    total: meta.total,
    totalPages: meta.totalPages,
  }, 'Tenants retrieved successfully');
}
```

---

### 3. Response Formats

**Success Response:**

```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": { ... },
  "meta": {
    "timestamp": "2025-12-06T02:38:00.000Z",
    "path": "/api/tenants"
  }
}
```

**Paginated Response:**

```json
{
  "success": true,
  "message": "Data retrieved successfully",
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 25,
    "totalPages": 3
  },
  "meta": {
    "timestamp": "2025-12-06T02:38:00.000Z",
    "path": "/api/tenants"
  }
}
```

**Error Response:**

```json
{
  "success": false,
  "message": "Tenant with ID 'invalid-id' not found",
  "error": "Not Found",
  "statusCode": 404,
  "meta": {
    "timestamp": "2025-12-06T02:38:00.000Z",
    "path": "/api/tenants/invalid-id"
  }
}
```

**Validation Error Response:**

```json
{
  "success": false,
  "message": "Validation failed",
  "error": "Bad Request",
  "statusCode": 400,
  "errors": [{ "message": "name should not be empty" }, { "message": "slug must be a string" }],
  "meta": {
    "timestamp": "2025-12-06T02:38:00.000Z",
    "path": "/api/tenants"
  }
}
```

---

### 4. TypeScript Types

```typescript
import { ApiResponse, ApiPaginatedResponse, ApiErrorResponse } from '@app/common';

// For success responses
const response: ApiResponse<Tenant> = {
  success: true,
  message: "...",
  data: tenant,
  meta: { ... }
};

// For paginated responses
const paginatedResponse: ApiPaginatedResponse<Tenant> = {
  success: true,
  message: "...",
  data: tenants,
  pagination: { ... },
  meta: { ... }
};

// For error responses
const errorResponse: ApiErrorResponse = {
  success: false,
  message: "...",
  error: "...",
  statusCode: 404,
  meta: { ... }
};
```
