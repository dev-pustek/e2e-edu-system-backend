import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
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
    private readonly configService: ConfigService,
    private readonly dataSource: DataSource,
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

    // Handle Private Database Provisioning
    if (createTenantDto.isPrivateDb) {
      const dbConfig = await this.provisionPrivateDatabase(tenant.slug);
      tenant.dbConfig = dbConfig;
    }

    const savedTenant = await this.tenantRepository.save(tenant);

    this.logger.log(`Created tenant: ${savedTenant.name} (${savedTenant.id})`);
    return savedTenant;
  }

  /**
   * Provision a new private database for the tenant
   */
  private async provisionPrivateDatabase(slug: string) {
    const randomSuffix = crypto.randomBytes(4).toString('hex');
    const dbName = `tenant_${slug.replace(/-/g, '_')}_${randomSuffix}`;
    const dbUser = `user_${slug.replace(/-/g, '_')}_${randomSuffix}`;
    const dbPassword = crypto.randomBytes(16).toString('hex');

    const host = this.configService.get<string>('DATABASE_HOST', 'localhost');
    const port = this.configService.get<number>('DATABASE_PORT', 5432);

    try {
      // 1. Create Database
      await this.dataSource.query(`CREATE DATABASE "${dbName}"`);
      this.logger.log(`Provisioned private database: ${dbName}`);

      // 2. Create User and Grant Privileges
      // Note: We need to execute these commands on the main database
      await this.dataSource.query(`CREATE USER "${dbUser}" WITH PASSWORD '${dbPassword}'`);
      await this.dataSource.query(`GRANT ALL PRIVILEGES ON DATABASE "${dbName}" TO "${dbUser}"`);
      // Also grant schema usage if needed, but usually owner has full access.
      // Make the new user the owner of the database for full control
      await this.dataSource.query(`ALTER DATABASE "${dbName}" OWNER TO "${dbUser}"`);

      this.logger.log(`Created database user: ${dbUser}`);

      // 3. Initialize the schema (create tables) using the NEW credentials
      // This verifies the credentials work and sets up the tables
      await this.initializeSchema(host, port, dbUser, dbPassword, dbName);

      // Return the config
      return {
        host,
        port,
        username: dbUser,
        password: dbPassword,
        database: dbName,
      };
    } catch (error: unknown) {
      this.logger.error(
        `Failed to provision database for slug ${slug}: ${(error as Error).message}`,
      );
      // Attempt cleanup if possible (not implemented here for brevity, but recommended)
      throw new Error('Failed to provision private database');
    }
  }

  /**
   * Initialize schema for a new private database
   */
  private async initializeSchema(
    host: string,
    port: number,
    username: string,
    password: string,
    database: string,
  ) {
    // Use require to load entities dynamically
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { TENANT_ENTITIES } = require('../database/entities/index') as {
      TENANT_ENTITIES: (new () => any)[];
    };

    const tempDataSource = new DataSource({
      type: 'postgres',
      host,
      port,
      username,
      password,
      database,
      entities: TENANT_ENTITIES,
      synchronize: true, // Force sync to create tables
      logging: false,
    });

    try {
      await tempDataSource.initialize();
      this.logger.log(`Schema initialized for ${database}`);
      await tempDataSource.destroy();
    } catch (error: unknown) {
      this.logger.error(`Failed to create private database: ${(error as Error).message}`);
      throw new BadRequestException(
        `Failed to create private database: ${(error as Error).message}`,
      );
      // If we throw, the tenant creation fails, which is probably good.
      if (tempDataSource.isInitialized) {
        await tempDataSource.destroy();
      }
      throw error;
    }
  }

  /**
   * Get tenant by ID
   */
  async getTenant(id: string): Promise<Tenant> {
    const tenant = await this.tenantRepository
      .createQueryBuilder('tenant')
      .where('tenant.id = :id', { id })
      .andWhere('tenant.deletedAt IS NULL')
      .addSelect('tenant.dbConfig') // Explicitly select dbConfig
      .getOne();

    if (!tenant) {
      throw new NotFoundException(`Tenant with ID '${id}' not found`);
    }

    return tenant;
  }

  /**
   * Get tenant by slug
   */
  async getTenantBySlug(slug: string): Promise<Tenant> {
    const tenant = await this.tenantRepository.findOne({ where: { slug } });
    if (!tenant) {
      throw new NotFoundException(`Tenant with slug '${slug}' not found`);
    }
    return tenant;
  }

  /**
   * Get tenant by domain
   */
  async getTenantByDomain(domain: string): Promise<Tenant> {
    const tenant = await this.tenantRepository.findOne({ where: { domain } });
    if (!tenant) {
      throw new NotFoundException(`Tenant with domain '${domain}' not found`);
    }
    return tenant;
  }

  /**
   * Get all tenants with pagination and filtering
   */
  async getAllTenants(query: {
    page?: number;
    limit?: number;
    status?: TenantStatus;
    search?: string;
    sortBy?: string;
    order?: 'ASC' | 'DESC';
  }): Promise<{
    data: Tenant[];
    meta: {
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    };
  }> {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const queryBuilder = this.tenantRepository
      .createQueryBuilder('tenant')
      .where('tenant.deletedAt IS NULL');

    // Filter by status
    if (query.status) {
      queryBuilder.andWhere('tenant.status = :status', { status: query.status });
    }

    // Search by name or slug
    if (query.search) {
      queryBuilder.andWhere('(tenant.name ILIKE :search OR tenant.slug ILIKE :search)', {
        search: `%${query.search}%`,
      });
    }

    // Sorting
    const sortBy = query.sortBy || 'createdAt';
    const order = query.order || 'DESC';
    queryBuilder.orderBy(`tenant.${sortBy}`, order);

    // Get total count
    const total = await queryBuilder.getCount();

    // Get paginated results
    const data = await queryBuilder.skip(skip).take(limit).getMany();

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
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
