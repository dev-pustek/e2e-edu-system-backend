import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import * as fs from 'fs';
import * as path from 'path';
import { exec } from 'child_process';
import * as util from 'util';
import archiver, { Archiver } from 'archiver';
import { BackupResult } from './interfaces/backup-config.interface';
import { GoogleDriveService } from './google-drive.service';

const execPromise = util.promisify(exec);

@Injectable()
export class BackupService {
  private readonly logger = new Logger(BackupService.name);
  private readonly backupDir = path.join(process.cwd(), 'backups');

  constructor(
    private configService: ConfigService,
    private googleDriveService: GoogleDriveService,
  ) {
    this.ensureBackupDirectory();
  }

  private ensureBackupDirectory() {
    if (!fs.existsSync(this.backupDir)) {
      fs.mkdirSync(this.backupDir, { recursive: true });
    }
  }

  // Run every 3 days at midnight
  @Cron('0 0 */3 * *')
  async scheduledBackup() {
    const enabled = this.configService.get<boolean>('BACKUP_ENABLED', true);
    if (!enabled) {
      this.logger.log('Scheduled backup skipped (disabled in config)');
      return;
    }

    this.logger.log('Starting scheduled backup (database + logs)');
    await this.createBackup();
  }

  async createBackup(): Promise<BackupResult> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const includeDatabase = this.configService.get<boolean>('BACKUP_INCLUDE_DATABASE', true);
    const includeLogs = this.configService.get<boolean>('BACKUP_INCLUDE_LOGS', true);

    const backupFiles: string[] = [];

    try {
      // Step 1: Create database dump
      if (includeDatabase) {
        const dbFilename = `database-${timestamp}.sql`;
        const dbPath = path.join(this.backupDir, dbFilename);
        await this.dumpDatabase(dbPath);
        this.logger.log(`Database dump created: ${dbFilename}`);
        backupFiles.push(dbPath);
      }

      // Step 2: Archive logs
      if (includeLogs) {
        const logsFilename = `logs-${timestamp}.tar`;
        const logsPath = path.join(this.backupDir, logsFilename);
        await this.archiveLogs(logsPath);
        this.logger.log(`Logs archived: ${logsFilename}`);
        backupFiles.push(logsPath);
      }

      // Step 3: Create combined archive
      const archiveFilename = `backup-${timestamp}.tar.gz`;
      const archivePath = path.join(this.backupDir, archiveFilename);
      await this.createTarGz(backupFiles, archivePath);
      this.logger.log(`Combined backup created: ${archiveFilename}`);

      // Cleanup individual files
      for (const file of backupFiles) {
        if (fs.existsSync(file)) {
          fs.unlinkSync(file);
        }
      }

      // Step 4: Upload to Google Drive
      const folderId = this.configService.get<string>('GOOGLE_DRIVE_FOLDER_ID');
      const driveFileId = await this.googleDriveService.uploadFile(archivePath, folderId);

      // Step 5: Get file size
      const stats = fs.statSync(archivePath);

      // Step 6: Cleanup old backups
      await this.cleanupOldBackups();

      const result: BackupResult = {
        success: true,
        filename: path.basename(archivePath),
        size: stats.size,
        timestamp: new Date(),
        driveFileId: driveFileId || undefined,
      };

      this.logger.log(
        `Backup completed successfully: ${result.filename} (${(result.size / 1024 / 1024).toFixed(2)} MB)`,
      );

      return result;
    } catch (error) {
      this.logger.error('Backup failed', error);

      // Cleanup on error
      for (const file of backupFiles) {
        if (fs.existsSync(file)) {
          fs.unlinkSync(file);
        }
      }

      return {
        success: false,
        filename: '',
        size: 0,
        timestamp: new Date(),
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  }

  private async dumpDatabase(outputPath: string): Promise<void> {
    const host = this.configService.get<string>('DATABASE_HOST', 'localhost');
    const port = this.configService.get<number>('DATABASE_PORT', 5432);
    const user = this.configService.get<string>('DATABASE_USER', 'postgres');
    const password = this.configService.get<string>('DATABASE_PASSWORD', 'postgres');
    const database = this.configService.get<string>('DATABASE_NAME', 'edudb');

    const command = `PGPASSWORD="${password}" pg_dump -h ${host} -p ${port} -U ${user} -d ${database} -F p -f ${outputPath}`;

    await execPromise(command);
  }

  private async compressFile(inputPath: string, outputPath: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const output = fs.createWriteStream(outputPath);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call
      const archive: Archiver = archiver('tar', {
        gzip: true,
        gzipOptions: { level: 9 },
      });

      output.on('close', () => resolve());
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      archive.on('error', (err: Error) => reject(err));

      // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      archive.pipe(output);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      archive.file(inputPath, { name: path.basename(inputPath) });
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      void archive.finalize();
    });
  }

  private async archiveLogs(outputPath: string): Promise<void> {
    const logsDir = this.configService.get<string>(
      'BACKUP_LOGS_DIRECTORY',
      path.join(process.cwd(), 'logs'),
    );

    if (!fs.existsSync(logsDir)) {
      this.logger.warn(`Logs directory not found: ${logsDir}`);
      return;
    }

    return new Promise((resolve, reject) => {
      const output = fs.createWriteStream(outputPath);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call
      const archive: Archiver = archiver('tar');

      output.on('close', () => resolve());
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      archive.on('error', (err: Error) => reject(err));

      // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      archive.pipe(output);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      archive.directory(logsDir, 'logs');
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      void archive.finalize();
    });
  }

  private async createTarGz(inputPaths: string[], outputPath: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const output = fs.createWriteStream(outputPath);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call
      const archive: Archiver = archiver('tar', {
        gzip: true,
        gzipOptions: { level: 9 },
      });

      output.on('close', () => resolve());
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      archive.on('error', (err: Error) => reject(err));

      // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      archive.pipe(output);

      for (const inputPath of inputPaths) {
        if (fs.existsSync(inputPath)) {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
          archive.file(inputPath, { name: path.basename(inputPath) });
        }
      }

      // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      void archive.finalize();
    });
  }

  private async cleanupOldBackups(): Promise<void> {
    const retentionDays = this.configService.get<number>('BACKUP_RETENTION_DAYS', 30);
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

    // Cleanup local files
    const files = fs.readdirSync(this.backupDir);
    for (const file of files) {
      const filePath = path.join(this.backupDir, file);
      const stats = fs.statSync(filePath);

      if (stats.mtime < cutoffDate) {
        fs.unlinkSync(filePath);
        this.logger.log(`Deleted old backup: ${file}`);
      }
    }

    // Cleanup Google Drive files
    const folderId = this.configService.get<string>('GOOGLE_DRIVE_FOLDER_ID');
    if (folderId) {
      const driveFiles = await this.googleDriveService.listFiles(folderId);
      for (const file of driveFiles) {
        const fileDate = new Date(file.createdTime);
        if (fileDate < cutoffDate) {
          await this.googleDriveService.deleteFile(file.id);
          this.logger.log(`Deleted old backup from Drive: ${file.name}`);
        }
      }
    }
  }
}
