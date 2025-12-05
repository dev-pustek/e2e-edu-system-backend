import { Module } from '@nestjs/common';
import { CommonService } from './common.service';
import { TenantModule } from './tenant/tenant.module';
import { DatabaseModule } from './database/database.module';

@Module({
  imports: [DatabaseModule, TenantModule],
  providers: [CommonService],
  exports: [CommonService, DatabaseModule, TenantModule],
})
export class CommonModule {}
