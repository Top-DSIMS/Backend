import { BadRequestException } from '@nestjs/common';
import { StorageUtilityService } from '@/modules/storage/storage-utility.service';

describe('StorageUtilityService', () => {
  const service = new StorageUtilityService();

  it('validateUploadedFile rejects application/x-sh', () => {
    expect(() =>
      service.validateUploadedFile({
        buffer: Buffer.from('x'),
        mimetype: 'application/x-sh',
        originalname: 'evil.sh',
        size: 1,
        fieldname: 'file',
      }),
    ).toThrow(BadRequestException);
  });

  it('validateUploadedFile accepts application/pdf with .pdf', () => {
    expect(() =>
      service.validateUploadedFile({
        buffer: Buffer.from('%PDF'),
        mimetype: 'application/pdf',
        originalname: 'doc.pdf',
        size: 4,
        fieldname: 'file',
      }),
    ).not.toThrow();
  });

  it('validateUploadedFile rejects pdf mime with wrong extension', () => {
    expect(() =>
      service.validateUploadedFile({
        buffer: Buffer.from('x'),
        mimetype: 'application/pdf',
        originalname: 'disguised.exe',
        size: 1,
        fieldname: 'file',
      }),
    ).toThrow(BadRequestException);
  });
});
