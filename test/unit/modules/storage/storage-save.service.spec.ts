import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { StorageSaveService } from '@/modules/storage/storage-save.service';
import { StorageConfigService } from '@/modules/storage/storage-config.service';
import { StorageUtilityService } from '@/modules/storage/storage-utility.service';

describe('StorageSaveService', () => {
  let service: StorageSaveService;
  let storageConfig: {
    isS3Available: jest.Mock;
    getS3Client: jest.Mock;
    getBucket: jest.Mock;
    getUploadPath: jest.Mock;
  };

  beforeEach(async () => {
    storageConfig = {
      isS3Available: jest.fn(),
      getS3Client: jest.fn(),
      getBucket: jest.fn(),
      getUploadPath: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StorageSaveService,
        { provide: StorageConfigService, useValue: storageConfig },
        StorageUtilityService,
      ],
    }).compile();

    service = module.get(StorageSaveService);
  });

  const pdfFile = {
    buffer: Buffer.from('x'),
    mimetype: 'application/pdf',
    originalname: 'a.pdf',
    size: 1,
    fieldname: 'file',
  };

  it('execute uses S3 when available', async () => {
    storageConfig.isS3Available.mockReturnValue(true);
    storageConfig.getS3Client.mockReturnValue({
      send: jest.fn().mockResolvedValue({}),
    });
    storageConfig.getBucket.mockReturnValue('bucket');

    const url = await service.execute(pdfFile as never, 'docs');
    expect(url).toContain('bucket');
    expect(url).toContain('amazonaws.com');
  });

  it('execute uses local path when S3 unavailable', async () => {
    storageConfig.isS3Available.mockReturnValue(false);
    storageConfig.getUploadPath.mockReturnValue('uploads');

    const url = await service.execute(pdfFile as never, 'docs');
    expect(url).toMatch(/^\/uploads\//);
  });

  it('execute rejects shell script MIME type', async () => {
    storageConfig.isS3Available.mockReturnValue(false);
    storageConfig.getUploadPath.mockReturnValue('uploads');
    await expect(
      service.execute(
        {
          buffer: Buffer.from('#!/bin/sh'),
          mimetype: 'application/x-sh',
          originalname: 'run.sh',
          size: 10,
          fieldname: 'file',
        } as never,
        'docs',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('execute accepts application/pdf', async () => {
    storageConfig.isS3Available.mockReturnValue(false);
    storageConfig.getUploadPath.mockReturnValue('uploads');
    const url = await service.execute(pdfFile as never, 'docs');
    expect(url).toMatch(/^\/uploads\//);
  });
});
