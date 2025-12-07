import { Injectable } from '@nestjs/common';
import { TenantAwareRepository } from '@app/common/database/tenant-aware.repository';
import { TenantContextService } from '@app/common/tenant/tenant-context.service';
import { TenantConnectionService } from '@app/common/database/tenant-connection.service';
import { User } from '../entities/user.entity';

@Injectable()
export class UserRepository extends TenantAwareRepository<User> {
  constructor(
    tenantContextService: TenantContextService,
    tenantConnectionService: TenantConnectionService,
  ) {
    super(tenantContextService, tenantConnectionService, User);
  }

  /**
   * Find a System Admin by email in the shared database.
   * This bypasses tenant context checks.
   */
  async findSystemAdminByEmail(email: string): Promise<User | null> {
    const dataSource = this.tenantConnectionService.getSharedDataSource();
    const repo = dataSource.getRepository(User);

    // We need to explicitly select the password because it has select: false in the entity
    return repo.findOne({
      where: { email },
      select: ['id', 'email', 'password', 'roles', 'isActive', 'firstName', 'lastName', 'tenantId'],
    });
  }

  /**
   * Find a System Admin by ID in the shared database.
   * This bypasses tenant context checks.
   */
  async findSystemAdminById(id: string): Promise<User | null> {
    const dataSource = this.tenantConnectionService.getSharedDataSource();
    const repo = dataSource.getRepository(User);

    return repo.findOne({
      where: { id },
      // We don't necessarily need password here for JWT validation, but consistent selection is good
      select: ['id', 'email', 'roles', 'isActive', 'firstName', 'lastName', 'tenantId'],
    });
  }
}
