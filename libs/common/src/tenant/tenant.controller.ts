import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { TenantService } from './tenant.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { QueryTenantDto } from './dto/query-tenant.dto';
import { Tenant } from '../database/entities/tenant.entity';
import { SkipTenantCheck } from './decorators/skip-tenant-check.decorator';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';
import { Roles } from '../decorators/roles.decorator';
import { Role } from '../enums/role.enum';

@SkipTenantCheck()
// Use MockAuthGuard temporarily until Auth system is implemented
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SUPER_ADMIN)
@Controller({
  path: 'tenants',
  version: '1',
})
export class TenantController {
  constructor(private readonly tenantService: TenantService) {}

  /**
   * Create a new tenant
   * POST /tenants
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() createTenantDto: CreateTenantDto): Promise<Tenant> {
    return this.tenantService.createTenant(createTenantDto);
  }

  /**
   * Public endpoint to look up tenant by slug or domain
   * GET /tenants/lookup?slug=my-school
   */
  @SkipTenantCheck()
  @Get('lookup')
  async lookup(@Query('slug') slug: string, @Query('domain') domain: string): Promise<Tenant> {
    if (slug) {
      return this.tenantService.getTenantBySlug(slug);
    }
    if (domain) {
      return this.tenantService.getTenantByDomain(domain);
    }
    throw new BadRequestException('Either slug or domain must be provided');
  }

  /**
   * Get all tenants with pagination and filtering
   * GET /tenants?page=1&limit=10&status=active&search=keyword
   */
  @Get()
  async findAll(@Query() query: QueryTenantDto) {
    return this.tenantService.getAllTenants(query);
  }

  /**
   * Get tenant by ID
   * GET /tenants/:id
   */
  @Roles(Role.SUPER_ADMIN, Role.TENANT_ADMIN, Role.STUDENT) // Allow tenant users to view their tenant details
  @Get(':id')
  async findOne(@Param('id') id: string): Promise<Tenant> {
    return this.tenantService.getTenant(id);
  }

  /**
   * Update tenant
   * PATCH /tenants/:id
   */
  @Patch(':id')
  async update(@Param('id') id: string, @Body() updateTenantDto: UpdateTenantDto): Promise<Tenant> {
    return this.tenantService.updateTenant(id, updateTenantDto);
  }

  /**
   * Suspend tenant
   * POST /tenants/:id/suspend
   */
  @Post(':id/suspend')
  async suspend(@Param('id') id: string): Promise<Tenant> {
    return this.tenantService.suspendTenant(id);
  }

  /**
   * Activate tenant
   * POST /tenants/:id/activate
   */
  @Post(':id/activate')
  async activate(@Param('id') id: string): Promise<Tenant> {
    return this.tenantService.activateTenant(id);
  }

  /**
   * Delete tenant (soft delete)
   * DELETE /tenants/:id
   */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id') id: string): Promise<void> {
    return this.tenantService.deleteTenant(id);
  }
}
