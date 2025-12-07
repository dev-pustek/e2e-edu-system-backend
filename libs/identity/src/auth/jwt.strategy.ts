import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Role } from '@app/common/enums/role.enum';
import { TenantService } from '@app/common/tenant/tenant.service';
import { TenantContextService } from '@app/common/tenant/tenant-context.service';
import { UserRepository } from '../repositories/user.repository';
import { User } from '../entities/user.entity';

interface JwtPayload {
  sub: string;
  email: string;
  roles: string[];
  tenantId: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private configService: ConfigService,
    private userRepository: UserRepository,
    private tenantService: TenantService,
    private tenantContextService: TenantContextService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET') || 'dev_secret_key_change_me',
    });
  }

  async validate(payload: JwtPayload) {
    const { sub: id, tenantId } = payload;
    let user: User | null = null;

    // If JWT contains tenantId, set tenant context before looking up user
    if (tenantId) {
      try {
        const tenant = await this.tenantService.getTenant(tenantId);
        if (tenant) {
          this.tenantContextService.setTenant(tenant);
        }
      } catch {
        // Tenant might not exist anymore, continue without context
      }
    }

    try {
      // Try to find user in the current tenant context (if set)
      user = await this.userRepository.findOne({ where: { id } });
    } catch {
      // If tenant context is not set, TenantAwareRepository might throw
      // We ignore this error and fall back to system admin check
    }

    // If user not found in tenant DB (or context not set), check shared DB for System Admin
    if (!user) {
      user = await this.userRepository.findSystemAdminById(id);

      // If found in shared DB, MUST be SUPER_ADMIN
      if (user && (!user.roles || !user.roles.includes(Role.SUPER_ADMIN))) {
        throw new UnauthorizedException('Access denied: Global user must be Super Admin');
      }
    }

    if (!user) {
      throw new UnauthorizedException();
    }

    if (!user.isActive) {
      throw new UnauthorizedException('User is inactive');
    }

    return user;
  }
}
