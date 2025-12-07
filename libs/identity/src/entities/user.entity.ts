import { Entity, Column, BeforeInsert } from 'typeorm';
import { BaseEntity } from '@app/common/database/base.entity';
import { Role } from '@app/common/enums/role.enum';
import * as bcrypt from 'bcrypt';

@Entity('users')
export class User extends BaseEntity {
  @Column({ unique: true })
  email: string;

  @Column({ select: false })
  password: string;

  @Column({ name: 'first_name' })
  firstName: string;

  @Column({ name: 'last_name', nullable: true })
  lastName: string;

  @Column({ type: 'simple-array', default: [Role.STUDENT] })
  roles: Role[];

  @Column({ default: true, name: 'is_active' })
  isActive: boolean;

  @BeforeInsert()
  async hashPassword() {
    if (this.password) {
      const salt = await bcrypt.genSalt();
      this.password = await bcrypt.hash(this.password, salt);
    }
  }

  async validatePassword(password: string): Promise<boolean> {
    return bcrypt.compare(password, this.password);
  }
}
