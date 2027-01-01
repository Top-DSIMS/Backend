import { GetObjectCommand } from '@aws-sdk/client-s3';
import { Injectable, NotFoundException } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import type { Readable } from 'stream';

import storageConfig from '../../config/storage';
import { StorageConfigService } from './storage-config.service';

const LOCAL_PREFIX = '/uploads/';

const CONTENT_TYPES: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
  '.csv': 'text/csv',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
};

export interface StoredFile {
  stream: Readable;
  contentType: string;
  size?: number;
  extension: string;
}

/** Reads files back from the storage that `StorageSaveService` wrote to. */
@Injectable()
export class StorageReadService {
  constructor(private readonly config: StorageConfigService) {}

  /**
   * Storage key behind a stored file URL, or null when the URL points anywhere
   * else. External URLs are never fetched on the caller's behalf.
   */
  keyFromUrl(fileUrl: string): string | null {
    let pathname: string;
    let host: string | null = null;
    if (fileUrl.startsWith('/')) {
      pathname = fileUrl.split(/[?#]/)[0];
    } else {
      try {
        const url = new URL(fileUrl);
        pathname = url.pathname;
        host = url.host.toLowerCase();
      } catch {
        return null;
      }
    }
    try {
      pathname = decodeURIComponent(pathname);
    } catch {
      return null;
    }

    let key: string;
    if (storageConfig.storageType === 's3') {
      if (!host || !this.s3Hosts().includes(host)) return null;
      key = pathname.replace(/^\/+/, '');
    } else {
      const mediaHost = this.hostOf(storageConfig.local.mediaUrl);
      if (host && host !== mediaHost) return null;
      if (!pathname.startsWith(LOCAL_PREFIX)) return null;
      key = pathname.slice(LOCAL_PREFIX.length);
    }
    const segments = key.split('/');
    const unsafe = segments.some((s) => !s || s === '.' || s === '..');
    return unsafe || key.includes('\\') || key.includes('\0') ? null : key;
  }

  async open(fileUrl: string): Promise<StoredFile> {
    const key = this.keyFromUrl(fileUrl);
    if (!key) {
      throw new NotFoundException('This file is not held in TopDS storage');
    }
    const extension = path.extname(key).toLowerCase();
    const contentType = CONTENT_TYPES[extension] ?? 'application/octet-stream';
    return this.config.usesS3()
      ? this.openS3(key, extension, contentType)
      : this.openLocal(key, extension, contentType);
  }

  private async openLocal(
    key: string,
    extension: string,
    contentType: string,
  ): Promise<StoredFile> {
    const root = this.config.getUploadPath();
    const fullPath = path.resolve(root, key);
    if (!fullPath.startsWith(root + path.sep)) {
      throw new NotFoundException('File not found');
    }
    const stat = await fs.promises.stat(fullPath).catch(() => null);
    if (!stat?.isFile()) {
      throw new NotFoundException('The file is no longer in storage');
    }
    return {
      stream: fs.createReadStream(fullPath),
      contentType,
      size: stat.size,
      extension,
    };
  }

  private async openS3(
    key: string,
    extension: string,
    contentType: string,
  ): Promise<StoredFile> {
    try {
      const object = await this.config
        .getS3Client()!
        .send(
          new GetObjectCommand({ Bucket: this.config.getBucket(), Key: key }),
        );
      return {
        stream: object.Body as Readable,
        contentType,
        size: object.ContentLength,
        extension,
      };
    } catch (error) {
      const name = (error as { name?: string })?.name;
      if (name === 'NoSuchKey' || name === 'NotFound') {
        throw new NotFoundException('The file is no longer in storage');
      }
      throw error;
    }
  }

  private s3Hosts(): string[] {
    const { aws } = storageConfig;
    const custom = aws.customDomain
      ?.replace(/^https?:\/\//, '')
      .split('/')[0]
      .toLowerCase();
    return [
      `${aws.bucket}.s3.${aws.region}.amazonaws.com`.toLowerCase(),
      ...(custom ? [custom] : []),
    ];
  }

  private hostOf(url: string): string | null {
    try {
      return new URL(url).host.toLowerCase();
    } catch {
      return null;
    }
  }
}
