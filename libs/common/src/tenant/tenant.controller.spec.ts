import { Test, TestingModule } from '@nestjs/testing';
import { TenantController } from './tenant.controller';
import { TenantService } from './tenant.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { QueryTenantDto } from './dto/query-tenant.dto';
import { Tenant } from '../database/entities/tenant.entity';
import { TenantStatus } from './enums/tenant-status.enum';
import { SubscriptionTier } from './enums/subscription-tier.enum';

describe('TenantController', () => {
  let controller: TenantController;
  let service: TenantService;

  const mockTenant: Tenant = {
    id: 'uuid',
    name: 'Test Tenant',
    slug: 'test-tenant',
    domain: 'test.com',
    status: TenantStatus.ACTIVE,
    subscriptionTier: SubscriptionTier.FREE,
    maxUsers: 10,
    settings: {},
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  const mockTenantService = {
    createTenant: jest.fn().mockResolvedValue(mockTenant),
    getAllTenants: jest.fn().mockResolvedValue({
      data: [mockTenant],
      meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
    }),
    getTenant: jest.fn().mockResolvedValue(mockTenant),
    updateTenant: jest.fn().mockResolvedValue({ ...mockTenant, name: 'Updated' }),
    suspendTenant: jest.fn().mockResolvedValue({ ...mockTenant, status: TenantStatus.SUSPENDED }),
    activateTenant: jest.fn().mockResolvedValue({ ...mockTenant, status: TenantStatus.ACTIVE }),
    deleteTenant: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TenantController],
      providers: [
        {
          provide: TenantService,
          useValue: mockTenantService,
        },
      ],
    }).compile();

    controller = module.get<TenantController>(TenantController);
    service = module.get<TenantService>(TenantService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should create a tenant', async () => {
      const dto: CreateTenantDto = {
        name: 'Test Tenant',
        slug: 'test-tenant',
      };
      const result = await controller.create(dto);
      expect(result).toEqual(mockTenant);
      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(service.createTenant).toHaveBeenCalledWith(dto);
    });
  });

  describe('findAll', () => {
    it('should return paginated tenants', async () => {
      const query: QueryTenantDto = { page: 1, limit: 10 };
      const result = await controller.findAll(query);
      expect(result).toEqual({
        data: [mockTenant],
        meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
      });
      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(service.getAllTenants).toHaveBeenCalledWith(query);
    });
  });

  describe('findOne', () => {
    it('should return a tenant', async () => {
      const result = await controller.findOne('uuid');
      expect(result).toEqual(mockTenant);
      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(service.getTenant).toHaveBeenCalledWith('uuid');
    });
  });

  describe('update', () => {
    it('should update a tenant', async () => {
      const dto: UpdateTenantDto = { name: 'Updated' };
      const result = await controller.update('uuid', dto);
      expect(result.name).toEqual('Updated');
      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(service.updateTenant).toHaveBeenCalledWith('uuid', dto);
    });
  });

  describe('suspend', () => {
    it('should suspend a tenant', async () => {
      const result = await controller.suspend('uuid');
      expect(result.status).toEqual(TenantStatus.SUSPENDED);
      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(service.suspendTenant).toHaveBeenCalledWith('uuid');
    });
  });

  describe('activate', () => {
    it('should activate a tenant', async () => {
      const result = await controller.activate('uuid');
      expect(result.status).toEqual(TenantStatus.ACTIVE);
      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(service.activateTenant).toHaveBeenCalledWith('uuid');
    });
  });

  describe('remove', () => {
    it('should delete a tenant', async () => {
      await controller.remove('uuid');
      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(service.deleteTenant).toHaveBeenCalledWith('uuid');
    });
  });
});
