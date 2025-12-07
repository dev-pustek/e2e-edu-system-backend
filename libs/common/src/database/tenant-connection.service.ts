import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { Tenant } from './entities/tenant.entity';
import { TENANT_ENTITIES } from './entities';

interface DbConfig {
  host?: string;
  port?: number;
  username?: string;
  password?: string;
  database?: string;
}

@Injectable()
export class TenantConnectionService implements OnModuleDestroy {
  private connectionMap = new Map<string, DataSource>();

  constructor(
    private readonly defaultDataSource: DataSource,
    private readonly configService: ConfigService,
  ) {}

  getSharedDataSource(): DataSource {
    return this.defaultDataSource;
  }

  async getTenantConnection(tenant: Tenant): Promise<DataSource> {
    // 1. If no private config, return default shared connection
    if (!tenant.dbConfig) {
      return this.defaultDataSource;
    }

    // 2. Check cache for existing connection
    const existingConnection = this.connectionMap.get(tenant.id);
    if (existingConnection) {
      if (existingConnection.isInitialized) {
        return existingConnection;
      }
      // If connection exists but not initialized (rare), remove it and recreate
      this.connectionMap.delete(tenant.id);
    }

    const dbConfig = tenant.dbConfig as DbConfig;

    // 3. Create new connection for private DB
    const newDataSource = new DataSource({
      type: 'postgres',
      host: dbConfig.host,
      port: dbConfig.port,
      username: dbConfig.username,
      password: dbConfig.password,
      database: dbConfig.database,
      entities: TENANT_ENTITIES, // Only load tenant-specific entities
      synchronize: this.configService.get<string>('NODE_ENV') !== 'production', // Auto-sync in dev
      logging: this.configService.get<string>('NODE_ENV') === 'development',
    });

    await newDataSource.initialize();
    this.connectionMap.set(tenant.id, newDataSource);

    console.log(`Initialized private connection for tenant: ${tenant.name} (${tenant.id})`);
    return newDataSource;
  }

  async onModuleDestroy() {
    // Close all private connections when app shuts down
    for (const [tenantId, connection] of this.connectionMap) {
      if (connection.isInitialized) {
        await connection.destroy();
        console.log(`Closed connection for tenant ${tenantId}`);
      }
    }
    this.connectionMap.clear();
  }
}
