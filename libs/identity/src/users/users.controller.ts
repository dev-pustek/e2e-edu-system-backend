import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '@app/common/guards/jwt-auth.guard';
import { RolesGuard } from '@app/common/guards/roles.guard';
import { Roles } from '@app/common/decorators/roles.decorator';
import { Role } from '@app/common/enums/role.enum';
import { TenantService } from '@app/common/tenant/tenant.service';
import { TenantContextService } from '@app/common/tenant/tenant-context.service';
import { OptionalTenantCheck } from '@app/common';
import { CreateUserDto } from './dto/create-user.dto';
import { AuthService } from '../auth/auth.service';

@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(
    private readonly authService: AuthService,
    private readonly tenantService: TenantService,
    private readonly tenantContextService: TenantContextService,
  ) {}

  @Post()
  @Roles(Role.SUPER_ADMIN, Role.TENANT_ADMIN)
  @OptionalTenantCheck() // Allow request without X-Tenant-ID header
  async create(@Body() createUserDto: CreateUserDto) {
    // If tenantId is provided in payload, set tenant context
    // This ensures the user is created in the correct database (private or shared)
    if (createUserDto.tenantId) {
      const tenant = await this.tenantService.getTenant(createUserDto.tenantId);

      // Set tenant context using enterWith for this async operation
      this.tenantContextService.setTenant(tenant);

      try {
        return await this.authService.createUser(createUserDto);
      } finally {
        // Context will be cleaned up automatically after the request
      }
    }

    // If no tenantId, create in shared database (for system admins)
    return this.authService.createUser(createUserDto);
  }
}
