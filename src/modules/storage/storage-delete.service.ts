import { DeleteObjectCommand } from '@aws-sdk/client-s3';
import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

import { StorageConfigService } from './storage-config.service';

@Injectable()
export class StorageDeleteService {
  constructor(private readonly storageConfigService: StorageConfigService) {}

  private async deleteFromS3(key: string): Promise<void> {
    const s3Client = this.storageConfigService.getS3Client();
    if (!s3Client) throw new Error('S3 client not initialized');
    await s3Client.send(
      new DeleteObjectCommand({
        Bucket: this.storageConfigService.getBucket(),
        Key: key,
      }),
    );
  }

  private async deleteLocally(relativePath: string): Promise<void> {
    // relativePath may be "/uploads/..." — strip leading /uploads/
    const stripped = relativePath.replace(/^\/uploads\//, '');
    const filePath = path.join(
      this.storageConfigService.getUploadPath(),
      stripped,
    );
    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found: ${relativePath}`);
    }
    await fs.promises.unlink(filePath);
  }

  /**
   * Delete a file by its stored URL or relative path.
   * For S3: pass the S3 key (path after bucket).
   * For local: pass the relative path as stored in DB (e.g. /uploads/...).
   */
  async execute(fileUrlOrKey: string): Promise<void> {
    try {
      if (this.storageConfigService.isS3Available()) {
        // Extract S3 key from full URL if needed
        const key = fileUrlOrKey.includes('amazonaws.com')
          ? fileUrlOrKey.split('.amazonaws.com/')[1]
          : fileUrlOrKey.replace(/^https?:\/\/[^/]+\//, '');
        await this.deleteFromS3(key);
      } else {
        await this.deleteLocally(fileUrlOrKey);
      }
    } catch (err: any) {
      throw new Error(
        `Failed to delete file: ${err.message ?? 'Unknown error'}`,
      );
    }
  }

  async executeMultiple(
    fileUrls: string[],
  ): Promise<{ success: string[]; failed: { url: string; error: string }[] }> {
    const results = {
      success: [] as string[],
      failed: [] as { url: string; error: string }[],
    };
    await Promise.all(
      fileUrls.map(async (url) => {
        try {
          await this.execute(url);
          results.success.push(url);
        } catch (err: any) {
          results.failed.push({ url, error: err.message ?? 'Unknown error' });
        }
      }),
    );
    return results;
  }
}
