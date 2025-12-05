import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { google, drive_v3 } from 'googleapis';
import * as fs from 'fs';
import * as path from 'path';

interface DriveFile {
  id: string;
  name: string;
  createdTime: string;
  size?: string | null;
}

@Injectable()
export class GoogleDriveService {
  private readonly logger = new Logger(GoogleDriveService.name);
  private drive: drive_v3.Drive | null = null;

  constructor(private configService: ConfigService) {
    this.initializeDrive();
  }

  private initializeDrive(): void {
    try {
      const keyPath = this.configService.get<string>('GOOGLE_SERVICE_ACCOUNT_KEY_PATH');

      if (!keyPath) {
        this.logger.warn('Google Drive service account key path not configured');
        return;
      }

      const auth = new google.auth.GoogleAuth({
        keyFile: keyPath,
        scopes: ['https://www.googleapis.com/auth/drive.file'],
      });

      this.drive = google.drive({ version: 'v3', auth });
      this.logger.log('Google Drive service initialized');
    } catch (error) {
      this.logger.error('Failed to initialize Google Drive', error);
    }
  }

  async uploadFile(filePath: string, folderId?: string): Promise<string | null> {
    if (!this.drive) {
      this.logger.error('Google Drive not initialized');
      return null;
    }

    try {
      const fileName = path.basename(filePath);
      const fileMetadata: drive_v3.Schema$File = {
        name: fileName,
      };

      if (folderId) {
        fileMetadata.parents = [folderId];
      }

      const media = {
        mimeType: 'application/gzip',
        body: fs.createReadStream(filePath),
      };

      const response = await this.drive.files.create({
        requestBody: fileMetadata,
        media: media,
        fields: 'id',
      });

      const fileId = response.data.id;
      if (fileId) {
        this.logger.log(`File uploaded to Google Drive: ${fileId}`);
        return fileId;
      }
      return null;
    } catch (error) {
      this.logger.error('Failed to upload file to Google Drive', error);
      return null;
    }
  }

  async deleteFile(fileId: string): Promise<boolean> {
    if (!this.drive) {
      return false;
    }

    try {
      await this.drive.files.delete({ fileId });
      this.logger.log(`File deleted from Google Drive: ${fileId}`);
      return true;
    } catch (error) {
      this.logger.error('Failed to delete file from Google Drive', error);
      return false;
    }
  }

  async listFiles(folderId?: string): Promise<DriveFile[]> {
    if (!this.drive) {
      return [];
    }

    try {
      const query = folderId ? `'${folderId}' in parents` : undefined;
      const response = await this.drive.files.list({
        q: query,
        fields: 'files(id, name, createdTime, size)',
        orderBy: 'createdTime desc',
      });

      const files = response.data.files;
      if (!files) {
        return [];
      }

      return files.map(file => ({
        id: file.id || '',
        name: file.name || '',
        createdTime: file.createdTime || '',
        size: file.size,
      }));
    } catch (error) {
      this.logger.error('Failed to list files from Google Drive', error);
      return [];
    }
  }
}
