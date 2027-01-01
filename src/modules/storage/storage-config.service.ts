import { HeadBucketCommand, S3Client } from '@aws-sdk/client-s3';
import {
  Injectable,
  Logger,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

import storageConfig from '../../config/storage';
import { Env } from '../../utils/env';

@Injectable()
export class StorageConfigService implements OnModuleInit {
  private readonly logger = new Logger(StorageConfigService.name);
  private s3Client: S3Client | null = null;
  private bucket: string;
  private uploadPath: string;

  onModuleInit() {
    const { aws, local, storageType } = storageConfig;
    if (aws.accessKeyId && aws.secretAccessKey) {
      this.s3Client = new S3Client({
        region: aws.region,
        credentials: {
          accessKeyId: aws.accessKeyId,
          secretAccessKey: aws.secretAccessKey,
        },
        tls: aws.useSSL,
      });
    }
    this.bucket = aws.bucket;
    this.uploadPath = path.resolve(process.cwd(), local.uploadPath);
    if (!fs.existsSync(this.uploadPath)) {
      fs.mkdirSync(this.uploadPath, { recursive: true });
    }
    if (storageType === 's3') {
      const { errors } = this.getConfigurationStatus();
      if (errors.length) this.logger.error(errors.join('; '));
    } else if (Env.nodeEnv === 'production') {
      this.logger.warn(
        `Uploads are written to ${this.uploadPath}. They survive a redeploy only if that folder is on a persistent disk; otherwise set STORAGE_TYPE=s3.`,
      );
    }
  }

  getS3Client(): S3Client | null {
    return this.s3Client;
  }

  getBucket(): string {
    return this.bucket;
  }

  getUploadPath(): string {
    return this.uploadPath;
  }

  getStorageType(): 's3' | 'local' {
    return storageConfig.storageType;
  }

  /**
   * True when uploads go to S3. `STORAGE_TYPE=s3` without working credentials
   * is an error, not a reason to write to a disk that a redeploy wipes.
   */
  usesS3(): boolean {
    if (storageConfig.storageType !== 's3') return false;
    if (!this.s3Client || !this.bucket) {
      throw new ServiceUnavailableException(
        'File storage is not configured correctly',
      );
    }
    return true;
  }

  isS3Available(): boolean {
    return storageConfig.storageType === 's3' && this.s3Client !== null;
  }

  isLocalStorageAvailable(): boolean {
    return !this.isS3Available();
  }

  async testS3Connection(): Promise<{
    success: boolean;
    message: string;
    details?: unknown;
  }> {
    const { aws } = storageConfig;
    if (!this.s3Client) {
      return {
        success: false,
        message: 'S3 client not initialized – check AWS credentials',
        details: {
          hasAccessKey: !!aws.accessKeyId,
          hasSecretKey: !!aws.secretAccessKey,
          hasRegion: !!aws.region,
          hasBucket: !!aws.bucket,
        },
      };
    }
    if (!this.bucket) {
      return { success: false, message: 'S3 bucket name is not configured' };
    }
    try {
      await this.s3Client.send(new HeadBucketCommand({ Bucket: this.bucket }));
      return {
        success: true,
        message: `Connected to S3 bucket: ${this.bucket}`,
        details: { bucket: this.bucket, region: aws.region },
      };
    } catch (err: any) {
      const msgs: Record<string, string> = {
        NoSuchBucket: `S3 bucket '${this.bucket}' does not exist`,
        AccessDenied: `Access denied to S3 bucket '${this.bucket}'`,
        InvalidAccessKeyId: 'Invalid AWS access key ID',
        SignatureDoesNotMatch: 'Invalid AWS secret access key',
        TimeoutError: 'S3 connection timed out',
      };
      return {
        success: false,
        message: msgs[err.name] ?? `S3 connection failed: ${err.message}`,
        details: { error: err.message, name: err.name },
      };
    }
  }

  getConfigurationStatus(): {
    isValid: boolean;
    errors: string[];
    warnings: string[];
    details: unknown;
  } {
    const { aws, local, storageType } = storageConfig;
    const errors: string[] = [];
    const warnings: string[] = [];

    if (storageType === 's3') {
      if (!aws.accessKeyId)
        errors.push('AWS_ACCESS_KEY_ID is required for S3 storage');
      if (!aws.secretAccessKey)
        errors.push('AWS_SECRET_ACCESS_KEY is required for S3 storage');
      if (!aws.region)
        errors.push('AWS_S3_REGION_NAME is required for S3 storage');
      if (!aws.bucket)
        errors.push('AWS_STORAGE_BUCKET_NAME is required for S3 storage');
      if (aws.customDomain) {
        warnings.push(
          `Using CloudFront/custom domain for file URLs: ${aws.customDomain}`,
        );
      }
      if (!aws.useSSL)
        warnings.push('AWS_S3_USE_SSL is False – connections will use HTTP');
      if (!aws.verify) {
        warnings.push(
          'AWS_S3_VERIFY is False – SSL certificate verification is disabled',
        );
      }
    } else {
      warnings.push('Using local storage – S3 configuration not required');
    }
    if (!local.uploadPath) errors.push('LOCAL_UPLOAD_PATH is required');

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      details: {
        storageType,
        aws: {
          hasAccessKey: !!aws.accessKeyId,
          hasSecretKey: !!aws.secretAccessKey,
          region: aws.region,
          bucket: aws.bucket,
          customDomain: aws.customDomain || null,
          useSSL: aws.useSSL,
          verify: aws.verify,
          s3ClientInitialized: !!this.s3Client,
        },
        local: {
          uploadPath: local.uploadPath,
          fullPath: this.uploadPath,
          exists: this.uploadPath ? fs.existsSync(this.uploadPath) : false,
        },
      },
    };
  }
}
