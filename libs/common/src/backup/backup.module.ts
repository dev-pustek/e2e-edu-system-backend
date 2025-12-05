import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { ConfigModule } from '@nestjs/config';
import { BackupService } from './backup.service';
import { GoogleDriveService } from './google-drive.service';

@Module({
  imports: [ScheduleModule.forRoot(), ConfigModule],
  providers: [BackupService, GoogleDriveService],
  exports: [BackupService],
})
export class BackupModule {}
