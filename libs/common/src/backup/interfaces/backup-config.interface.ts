export interface BackupConfig {
  enabled: boolean;
  scheduleCron: string;
  retentionDays: number;
  compression: boolean;
  googleDriveFolderId?: string;
  includeDatabase: boolean;
  includeLogs: boolean;
  logsDirectory?: string;
}

export interface BackupResult {
  success: boolean;
  filename: string;
  size: number;
  timestamp: Date;
  driveFileId?: string;
  error?: string;
}
