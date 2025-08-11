import { Injectable, Logger } from '@nestjs/common';
import { createWriteStream, promises as fs } from 'fs';
import { join } from 'path';
import { Readable } from 'stream';
import { v4 as uuidv4 } from 'uuid';
import { ConfigService } from '@nestjs/config';
export interface UploadResult {
  url: string;
  path: string;
  size: number;
  mimeType: string;
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly uploadDir: string;
  private readonly storageProvider: string;

  constructor(private readonly configService: ConfigService) {
    this.uploadDir = this.configService.get<string>('UPLOAD_DIR') || 'uploads';
    this.storageProvider = this.configService.get<string>('STORAGE_PROVIDER') || 'local';

    this.ensureUploadDirectory().catch((error) => {
      this.logger.error('Failed to ensure upload directory', error);
      throw error;
    });
  }

  async uploadFile(
    stream: Readable,
    filename: string,
    mimeType?: string,
  ): Promise<UploadResult> {
    switch (this.storageProvider) {
      case 'local':
        return this.uploadToLocal(stream, filename, mimeType);
      default:
        return this.uploadToLocal(stream, filename, mimeType);
    }
  }

  private async uploadToLocal(
    stream: Readable,
    filename: string,
    mimeType?: string,
  ): Promise<UploadResult> {
    try {
      const sanitizedFilename = this.sanitizeFilename(filename);
      const uniqueFilename = `${Date.now()}-${uuidv4()}-${sanitizedFilename}`;
      const filePath = join(this.uploadDir, uniqueFilename);

      await this.saveStreamToFile(stream, filePath);
      const stats = await fs.stat(filePath);

      const url = `/uploads/${uniqueFilename}`;

      this.logger.debug(`File uploaded to local storage: ${filePath}`);

      return {
        url,
        path: filePath,
        size: stats.size,
        mimeType: mimeType || 'application/octet-stream',
      };
    } catch (error) {
      this.logger.error('Local upload failed', error);
      throw new Error(`Local upload failed: ${error.message}`);
    }
  }

  private async saveStreamToFile(stream: Readable, filePath: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const writeStream = createWriteStream(filePath);
      
      stream.pipe(writeStream);
      
      writeStream.on('finish', resolve);
      writeStream.on('error', reject);
      stream.on('error', reject);
    });
  }

  private sanitizeFilename(filename: string): string {
    // Remove or replace dangerous characters
    return filename
      .replace(/[^a-zA-Z0-9.-]/g, '_')
      .replace(/_{2,}/g, '_')
      .substring(0, 100); // Limit length
  }

  private async ensureUploadDirectory(): Promise<void> {
    try {
      await fs.mkdir(this.uploadDir, { recursive: true });
      this.logger.debug(`Upload directory ensured: ${this.uploadDir}`);
    } catch (error) {
      this.logger.error('Failed to create upload directory', error);
      throw error;
    }
  }

  async deleteFile(path: string): Promise<void> {
    try {
      await fs.unlink(path);
      this.logger.debug(`File deleted: ${path}`);
    } catch (error) {
      this.logger.warn(`Failed to delete file: ${path}`, error);
    }
  }

  async getFileUrl(path: string): Promise<string> {
    // For local storage, return a relative URL
    // For cloud storage, this would return the full URL
    const filename = path.split('/').pop();
    return `/uploads/${filename}`;
  }
}

