import { Injectable, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Role } from '@app/common/enums/role.enum';
import { UserRepository } from '../repositories/user.repository';
import { User } from '../entities/user.entity';
import { RegisterDto } from './dto/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly jwtService: JwtService,
  ) {}

  async validateUser(email: string, pass: string): Promise<Omit<User, 'password'> | null> {
    console.log('=== validateUser START ===');
    console.log('Email:', email);
    console.log('Password length:', pass?.length);

    let user: User | null = null;

    try {
      console.log('Attempting to find user in tenant context...');
      // Try to find user in the current tenant context
      user = await this.userRepository.findOne({
        where: { email },
        select: [
          'id',
          'email',
          'password',
          'roles',
          'isActive',
          'firstName',
          'lastName',
          'tenantId',
        ],
      });
      console.log('User found in tenant context:', user ? `Yes (ID: ${user.id})` : 'No');
      if (user) {
        console.log('User password hash:', user.password?.substring(0, 20) + '...');
      }
    } catch (error) {
      console.log('Error finding user in tenant context:', (error as Error).message);
      // If tenant context is missing, TenantAwareRepository throws an error.
      // In this case, we check if the user is a System Admin in the shared database.
      if ((error as Error).message === 'Tenant context not set') {
        console.log('Tenant context not set, checking for SUPER_ADMIN in shared DB...');
        user = await this.userRepository.findSystemAdminByEmail(email);

        // If user found in shared DB, verify they are SUPER_ADMIN
        if (user && (!user.roles || !user.roles.includes(Role.SUPER_ADMIN))) {
          console.log('User found but not SUPER_ADMIN, rejecting');
          return null; // Only SUPER_ADMINs can login without tenant context
        }
        console.log('SUPER_ADMIN found:', user ? 'Yes' : 'No');
      } else {
        console.error('Unexpected error:', error);
        throw error;
      }
    }

    if (user) {
      console.log('Comparing passwords...');
      const isMatch = await bcrypt.compare(pass, user.password);
      console.log('Password match:', isMatch);

      if (isMatch) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { password, ...result } = user;
        console.log('=== validateUser SUCCESS ===');
        return result as unknown as Omit<User, 'password'>;
      } else {
        console.log('=== validateUser FAILED: Password mismatch ===');
      }
    } else {
      console.log('=== validateUser FAILED: User not found ===');
    }

    return null;
  }

  async login(user: Omit<User, 'password'> | User) {
    const payload = {
      email: user.email,
      sub: user.id,
      roles: user.roles,
      tenantId: user.tenantId,
    };
    return {
      access_token: await this.jwtService.signAsync(payload),
      user: user,
    };
  }

  async register(registerDto: RegisterDto) {
    const { email, password, firstName, lastName, tenantId } = registerDto;

    const existingUser = await this.userRepository.findOne({ where: { email } });
    if (existingUser) {
      throw new ConflictException('Email already exists');
    }

    const user = this.userRepository.create({
      email,
      password,
      firstName,
      lastName,
      tenantId,
      roles: [Role.STUDENT], // Public registration always creates STUDENT
    });

    await this.userRepository.save(user);

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _, ...userWithoutPassword } = user;
    return this.login(userWithoutPassword as Omit<User, 'password'>);
  }

  async createUser(createUserDto: {
    email: string;
    password: string;
    firstName: string;
    lastName?: string;
    tenantId?: string;
    role?: Role;
  }) {
    const { email, password, firstName, lastName, tenantId, role } = createUserDto;

    const existingUser = await this.userRepository.findOne({ where: { email } });
    if (existingUser) {
      throw new ConflictException('Email already exists');
    }

    // Hash password before creating user (don't rely on @BeforeInsert hook)
    const hashedPassword = await bcrypt.hash(password, 10);

    const user = this.userRepository.create({
      email,
      password: hashedPassword, // Use hashed password
      firstName,
      lastName,
      tenantId,
      roles: role ? [role] : [Role.STUDENT],
    });

    await this.userRepository.save(user);

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _, ...userWithoutPassword } = user;
    return userWithoutPassword;
  }
}
