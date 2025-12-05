import { Injectable, NotFoundException, ConflictException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { Tenant } from '../database/entities/tenant.entity';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { TenantStatus } from './enums/tenant-status.enum';

@Injectable()
export class TenantService {
  private readonly logger = new Logger(TenantService.name);

  constructor(
    @InjectRepository(Tenant)
    private readonly tenantRepository: Repository<Tenant>,
  ) {}

  /**
   * Create a new tenant
   */
  async createTenant(createTenantDto: CreateTenantDto): Promise<Tenant> {
    // Check if slug already exists
    const existingTenant = await this.tenantRepository.findOne({
      where: { slug: createTenantDto.slug },
    });

    if (existingTenant) {
      throw new ConflictException(`Tenant with slug '${createTenantDto.slug}' already exists`);
    }

    const tenant = this.tenantRepository.create(createTenantDto);
    const savedTenant = await this.tenantRepository.save(tenant);

    this.logger.log(`Created tenant: ${savedTenant.name} (${savedTenant.id})`);
    return savedTenant;
  }

  /**
   * Get tenant by ID
   */
  async getTenant(id: string): Promise<Tenant> {
    const tenant = await this.tenantRepository.findOne({
      where: { id, deletedAt: IsNull() },
    });

    if (!tenant) {
      throw new NotFoundException(`Tenant with ID '${id}' not found`);
    }

    return tenant;
  }

  /**
   * Get tenant by slug
   */
  async getTenantBySlug(slug: string): Promise<Tenant> {
    const tenant = await this.tenantRepository.findOne({
      where: { slug, deletedAt: IsNull() },
    });

    if (!tenant) {
      throw new NotFoundException(`Tenant with slug '${slug}' not found`);
    }

    return tenant;
  }

  /**
   * Get all tenants
   */
  async getAllTenants(): Promise<Tenant[]> {
    return this.tenantRepository.find({
      where: { deletedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Update tenant
   */
  async updateTenant(id: string, updateTenantDto: UpdateTenantDto): Promise<Tenant> {
    const tenant = await this.getTenant(id);

    // Check slug uniqueness if being updated
    if (updateTenantDto.slug && updateTenantDto.slug !== tenant.slug) {
      const existingTenant = await this.tenantRepository.findOne({
        where: { slug: updateTenantDto.slug },
      });

      if (existingTenant) {
        throw new ConflictException(`Tenant with slug '${updateTenantDto.slug}' already exists`);
      }
    }

    Object.assign(tenant, updateTenantDto);
    const updatedTenant = await this.tenantRepository.save(tenant);

    this.logger.log(`Updated tenant: ${updatedTenant.name} (${updatedTenant.id})`);
    return updatedTenant;
  }

  /**
   * Suspend tenant
   */
  async suspendTenant(id: string): Promise<Tenant> {
    const tenant = await this.getTenant(id);
    tenant.status = TenantStatus.SUSPENDED;
    const suspendedTenant = await this.tenantRepository.save(tenant);

    this.logger.warn(`Suspended tenant: ${suspendedTenant.name} (${suspendedTenant.id})`);
    return suspendedTenant;
  }

  /**
   * Activate tenant
   */
  async activateTenant(id: string): Promise<Tenant> {
    const tenant = await this.getTenant(id);
    tenant.status = TenantStatus.ACTIVE;
    const activatedTenant = await this.tenantRepository.save(tenant);

    this.logger.log(`Activated tenant: ${activatedTenant.name} (${activatedTenant.id})`);
    return activatedTenant;
  }

  /**
   * Soft delete tenant
   */
  async deleteTenant(id: string): Promise<void> {
    const tenant = await this.getTenant(id);
    tenant.deletedAt = new Date();
    await this.tenantRepository.save(tenant);

    this.logger.warn(`Deleted tenant: ${tenant.name} (${tenant.id})`);
  }
}
