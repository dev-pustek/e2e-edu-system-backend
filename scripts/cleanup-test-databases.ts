import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { TenantService } from '@app/common/tenant/tenant.service';
import * as readline from 'readline';
import { AppModule } from '../apps/e2e-edu-sistem/src/app.module';

/**
 * Cleanup script to remove test databases created during development/testing
 *
 * This script will:
 * 1. Find all tenant databases (databases starting with 'tenant_')
 * 2. Show you the list for confirmation
 * 3. Drop the databases and delete tenant records
 *
 * Usage:
 *   npx ts-node -r tsconfig-paths/register scripts/cleanup-test-databases.ts
 *
 * Options:
 *   --auto: Skip confirmation prompts (DANGEROUS!)
 *   --pattern=<pattern>: Only delete databases matching pattern (e.g., --pattern=debug)
 */

async function cleanup() {
  const app = await NestFactory.create(AppModule);
  await app.init();

  const dataSource = app.get(DataSource);
  const tenantService = app.get(TenantService);

  const args = process.argv.slice(2);
  const autoMode = args.includes('--auto');
  const patternArg = args.find(arg => arg.startsWith('--pattern='));
  const pattern = patternArg ? patternArg.split('=')[1] : null;

  console.log('🔍 Scanning for tenant databases...\n');

  // Get all databases
  const result = await dataSource.query(`
    SELECT datname 
    FROM pg_database 
    WHERE datname LIKE 'tenant_%' 
    AND datistemplate = false
    ORDER BY datname
  `);

  let databases = result.map((row: any) => row.datname);

  // Filter by pattern if provided
  if (pattern) {
    databases = databases.filter((db: string) => db.includes(pattern));
    console.log(`📌 Filtering by pattern: "${pattern}"\n`);
  }

  if (databases.length === 0) {
    console.log('✅ No tenant databases found to clean up.');
    await app.close();
    return;
  }

  console.log(`Found ${databases.length} tenant database(s):\n`);
  databases.forEach((db: string, index: number) => {
    console.log(`  ${index + 1}. ${db}`);
  });
  console.log('');

  // Get confirmation
  if (!autoMode) {
    const confirmed = await askConfirmation(
      `⚠️  Are you sure you want to DELETE all ${databases.length} database(s)? This CANNOT be undone! (yes/no): `,
    );

    if (!confirmed) {
      console.log('❌ Cleanup cancelled.');
      await app.close();
      return;
    }
  }

  console.log('\n🗑️  Starting cleanup...\n');

  let successCount = 0;
  let errorCount = 0;

  for (const dbName of databases) {
    try {
      console.log(`  Dropping database: ${dbName}...`);

      // Terminate active connections to the database
      await dataSource.query(`
        SELECT pg_terminate_backend(pg_stat_activity.pid)
        FROM pg_stat_activity
        WHERE pg_stat_activity.datname = '${dbName}'
        AND pid <> pg_backend_pid()
      `);

      // Drop the database
      await dataSource.query(`DROP DATABASE IF EXISTS "${dbName}"`);

      // Find and delete the tenant record
      const slug = dbName.replace('tenant_', '');
      const tenants = await dataSource.query(`SELECT id FROM tenants WHERE slug = $1`, [slug]);

      if (tenants.length > 0) {
        await dataSource.query(`DELETE FROM tenants WHERE id = $1`, [tenants[0].id]);
        console.log(`  ✓ Deleted tenant record for: ${slug}`);
      }

      successCount++;
    } catch (error: unknown) {
      console.error(`  ✗ Error dropping ${dbName}:`, (error as Error).message);
      errorCount++;
    }
  }

  console.log('\n' + '='.repeat(50));
  console.log(`✅ Cleanup complete!`);
  console.log(`   Successfully deleted: ${successCount}`);
  if (errorCount > 0) {
    console.log(`   Failed: ${errorCount}`);
  }
  console.log('='.repeat(50) + '\n');

  await app.close();
}

function askConfirmation(question: string): Promise<boolean> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise(resolve => {
    rl.question(question, answer => {
      rl.close();
      resolve(answer.toLowerCase() === 'yes');
    });
  });
}

cleanup().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
