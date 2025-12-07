import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { TenantService } from './tenant.service';
import { TenantContextService } from './tenant-context.service';
import { Tenant } from '../database/entities/tenant.entity';
import { TenantStatus } from './enums/tenant-status.enum';
import { SubscriptionTier } from './enums/subscription-tier.enum';
import { CreateTenantDto } from './dto/create-tenant.dto';

describe('TenantService', () => {
  let service: TenantService;
  let repository: Repository<Tenant>;

  const mockTenant: Tenant = {
    id: 'uuid',
    name: 'Test Tenant',
    slug: 'test-tenant',
    domain: 'test.com',
    status: TenantStatus.ACTIVE,
    subscriptionTier: SubscriptionTier.FREE,
    maxUsers: 10,
    settings: {},
    dbConfig: null,
    isHybrid: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  const mockRepository = {
    create: jest.fn().mockReturnValue(mockTenant),
    save: jest.fn().mockResolvedValue(mockTenant),
    findOne: jest.fn(),
    createQueryBuilder: jest.fn(() => ({
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getCount: jest.fn().mockResolvedValue(1),
      getMany: jest.fn().mockResolvedValue([mockTenant]),
      getOne: jest.fn().mockResolvedValue(mockTenant),
    })),
    softDelete: jest.fn().mockResolvedValue({ affected: 1 }),
  };

  const mockTenantContextService = {
    getTenantId: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn((key: string) => {
      const config = {
        DB_HOST: 'localhost',
        DB_PORT: 5432,
        DB_USERNAME: 'test',
        DB_PASSWORD: 'test',
        DB_DATABASE: 'test',
      };
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
      return config[key];
    }),
  };

  const mockDataSource = {
    createQueryRunner: jest.fn(() => ({
      connect: jest.fn(),
      startTransaction: jest.fn(),
      commitTransaction: jest.fn(),
      rollbackTransaction: jest.fn(),
      release: jest.fn(),
      manager: {
        query: jest.fn(),
      },
    })),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TenantService,
        {
          provide: getRepositoryToken(Tenant),
          useValue: mockRepository,
        },
        {
          provide: TenantContextService,
          useValue: mockTenantContextService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
      ],
    }).compile();

    service = module.get<TenantService>(TenantService);
    repository = module.get<Repository<Tenant>>(getRepositoryToken(Tenant));
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createTenant', () => {
    it('should create a tenant', async () => {
      const dto: CreateTenantDto = {
        name: 'Test Tenant',
        slug: 'test-tenant',
      };

      const result = await service.createTenant(dto);
      expect(result).toEqual(mockTenant);
      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(repository.create).toHaveBeenCalledWith(dto);
      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(repository.save).toHaveBeenCalled();
    });
  });

  describe('getAllTenants', () => {
    it('should return paginated tenants', async () => {
      const result = await service.getAllTenants({ page: 1, limit: 10 });
      expect(result.data).toEqual([mockTenant]);
      expect(result.meta.total).toEqual(1);
    });
  });

  describe('getTenant', () => {
    it('should return a tenant', async () => {
      mockRepository.findOne.mockResolvedValue(mockTenant);
      const result = await service.getTenant('uuid');
      expect(result).toEqual(mockTenant);
    });

    it('should throw NotFoundException if tenant not found', async () => {
      // Mock the query builder to return null
      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getCount: jest.fn().mockResolvedValue(0),
        getMany: jest.fn().mockResolvedValue([]),
        getOne: jest.fn().mockResolvedValue(null),
      };
      mockRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);

      await expect(service.getTenant('uuid')).rejects.toThrow(NotFoundException);
    });
  });

  describe('getTenantBySlug', () => {
    it('should return a tenant by slug', async () => {
      mockRepository.findOne.mockResolvedValue(mockTenant);
      const result = await service.getTenantBySlug('test-tenant');
      expect(result).toEqual(mockTenant);
    });

    it('should throw NotFoundException if tenant not found by slug', async () => {
      mockRepository.findOne.mockResolvedValue(null);
      await expect(service.getTenantBySlug('test-tenant')).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateTenant', () => {
    it('should update a tenant', async () => {
      // Mock the query builder to return mockTenant for getTenant call
      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(mockTenant),
      };
      mockRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
      mockRepository.findOne.mockResolvedValue(null);
      mockRepository.save.mockResolvedValue({ ...mockTenant, name: 'Updated' });

      const result = await service.updateTenant('uuid', { name: 'Updated' });
      expect(result.name).toEqual('Updated');
    });
  });

  describe('suspendTenant', () => {
    it('should suspend a tenant', async () => {
      // Mock the query builder to return mockTenant for getTenant call
      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(mockTenant),
      };
      mockRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
      mockRepository.save.mockResolvedValue({ ...mockTenant, status: TenantStatus.SUSPENDED });

      const result = await service.suspendTenant('uuid');
      expect(result.status).toEqual(TenantStatus.SUSPENDED);
    });
  });

  describe('activateTenant', () => {
    it('should activate a tenant', async () => {
      // Mock the query builder to return mockTenant for getTenant call
      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(mockTenant),
      };
      mockRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
      mockRepository.save.mockResolvedValue({ ...mockTenant, status: TenantStatus.ACTIVE });

      const result = await service.activateTenant('uuid');
      expect(result.status).toEqual(TenantStatus.ACTIVE);
    });
  });

  describe('deleteTenant', () => {
    it('should delete a tenant', async () => {
      // Mock the query builder to return mockTenant for getTenant call
      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(mockTenant),
      };
      mockRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);

      await service.deleteTenant('uuid');
      expect(mockRepository.save).toHaveBeenCalled();
    });
  });
});
