import { IsString, IsNotEmpty, IsOptional, IsEnum, IsInt, Min } from 'class-validator';
import { TenantStatus } from '../enums/tenant-status.enum';
import { SubscriptionTier } from '../enums/subscription-tier.enum';

export class CreateTenantDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  slug: string;

  @IsString()
  @IsOptional()
  domain?: string;

  @IsEnum(TenantStatus)
  @IsOptional()
  status?: TenantStatus;

  @IsEnum(SubscriptionTier)
  @IsOptional()
  subscriptionTier?: SubscriptionTier;

  @IsInt()
  @Min(1)
  @IsOptional()
  maxUsers?: number;

  @IsOptional()
  settings?: Record<string, any>;

  @IsOptional()
  dbConfig?: any; // In production, validate this structure!

  @IsOptional()
  isPrivateDb?: boolean;
}
