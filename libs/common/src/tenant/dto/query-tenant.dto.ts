import { IsOptional, IsEnum, IsString } from 'class-validator';
import { PaginationDto } from '../../dto/pagination.dto';
import { TenantStatus } from '../enums/tenant-status.enum';

export class QueryTenantDto extends PaginationDto {
  @IsOptional()
  @IsEnum(TenantStatus)
  status?: TenantStatus;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  sortBy?: string = 'createdAt';

  @IsOptional()
  @IsEnum(['ASC', 'DESC'])
  order?: 'ASC' | 'DESC' = 'DESC';
}
