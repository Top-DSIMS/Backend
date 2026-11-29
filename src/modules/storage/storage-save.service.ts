import { PutObjectCommand } from '@aws-sdk/client-s3';
import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

import storageConfig from '../../config/storage';
import { StorageConfigService } from './storage-config.service';
import { StoragePathService } from './storage-path.service';
import { ParsedFile, StorageUtilityService } from './storage-utility.service';

@Injectable()
export class StorageSaveService {
  constructor(
    private readonly storageConfigService: StorageConfigService,
    private readonly storageUtilityService: StorageUtilityService,
  ) {}

  private buildS3Url(key: string): string {
    const { aws } = storageConfig;
    if (aws.customDomain) {
      const protocol = aws.useSSL ? 'https' : 'http';
      const domain = aws.customDomain
        .replace(/^https?:\/\//, '')
        .replace(/\/$/, '');
      return `${protocol}://${domain}/${key}`;
    }
    return `https://${this.storageConfigService.getBucket()}.s3.${aws.region}.amazonaws.com/${key}`;
  }

  private async saveToS3(
    file: ParsedFile,
    uploadPath: string,
  ): Promise<string> {
    const s3Client = this.storageConfigService.getS3Client();
    const bucket = this.storageConfigService.getBucket();
    if (!s3Client)
      throw new Error('S3 client not initialized – check AWS credentials');
    if (!bucket) throw new Error('S3 bucket name is not configured');

    await s3Client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: uploadPath,
        Body: new Uint8Array(file.buffer),
        ContentType: file.mimetype,
      }),
    );
    return this.buildS3Url(uploadPath);
  }

  private async saveLocally(
    file: ParsedFile,
    uploadPath: string,
  ): Promise<string> {
    const basePath = this.storageConfigService.getUploadPath();
    const fullPath = path.join(basePath, uploadPath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    await fs.promises.writeFile(fullPath, new Uint8Array(file.buffer));
    return `/uploads/${uploadPath}`;
  }

  async execute(file: ParsedFile, folder: string): Promise<string> {
    this.storageUtilityService.validateUploadedFile(file);
    const filename = this.storageUtilityService.generateFileName(file);
    const uploadPath = StoragePathService.generateSimplePath(folder, filename);
    return this.storageConfigService.isS3Available()
      ? this.saveToS3(file, uploadPath)
      : this.saveLocally(file, uploadPath);
  }

  async executeWithPath(
    file: ParsedFile,
    entityType: string,
    entityId: string,
    category: string,
  ): Promise<string> {
    this.storageUtilityService.validateUploadedFile(file);
    const filename = this.storageUtilityService.generateFileName(file);
    const uploadPath = StoragePathService.generateUploadPath(
      entityType,
      entityId,
      category,
      filename,
    );
    return this.storageConfigService.isS3Available()
      ? this.saveToS3(file, uploadPath)
      : this.saveLocally(file, uploadPath);
  }

  async executeMultiple(
    files: ParsedFile[],
    folder: string,
  ): Promise<string[]> {
    return Promise.all(files.map((f) => this.execute(f, folder)));
  }

  async executeMultipleWithPath(
    files: ParsedFile[],
    entityType: string,
    entityId: string,
    category: string,
  ): Promise<string[]> {
    return Promise.all(
      files.map((f) => this.executeWithPath(f, entityType, entityId, category)),
    );
  }
}
