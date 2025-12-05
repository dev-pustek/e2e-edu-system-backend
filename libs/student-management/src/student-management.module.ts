import { Module } from '@nestjs/common';
import { StudentManagementService } from './student-management.service';

@Module({
  providers: [StudentManagementService],
  exports: [StudentManagementService],
})
export class StudentManagementModule {}
