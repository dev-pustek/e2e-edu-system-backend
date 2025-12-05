import { IsString, IsNumber, IsEnum } from 'class-validator';

export enum Environment {
  Development = 'development',
  Staging = 'staging',
  Production = 'production',
}

export class EnvironmentVariables {
  @IsEnum(Environment)
  NODE_ENV: Environment;

  @IsString()
  DATABASE_HOST: string;

  @IsNumber()
  DATABASE_PORT: number;

  @IsString()
  DATABASE_USER: string;

  @IsString()
  DATABASE_PASSWORD: string;

  @IsString()
  DATABASE_NAME: string;

  @IsString()
  JWT_SECRET: string;

  @IsString()
  JWT_EXPIRATION: string;

  // Backup Configuration
  @IsString()
  BACKUP_ENABLED?: string;

  @IsString()
  BACKUP_SCHEDULE_CRON?: string;

  @IsNumber()
  BACKUP_RETENTION_DAYS?: number;

  @IsString()
  BACKUP_INCLUDE_DATABASE?: string;

  @IsString()
  BACKUP_INCLUDE_LOGS?: string;

  @IsString()
  BACKUP_LOGS_DIRECTORY?: string;

  @IsString()
  GOOGLE_DRIVE_FOLDER_ID?: string;

  @IsString()
  GOOGLE_SERVICE_ACCOUNT_KEY_PATH?: string;
}
