import {
  CallHandler,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { MultipartFile, MultipartValue } from '@fastify/multipart';
import { Observable } from 'rxjs';

import { ParsedFile } from '../../modules/storage/storage-utility.service';

const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100 MB

const ALLOWED_MIME_TYPES = new Set([
  // Images
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'image/bmp',
  'image/tiff',
  // Videos
  'video/mp4',
  'video/mkv',
  'video/webm',
  'video/quicktime',
  'video/avi',
  'video/x-msvideo',
  // Documents
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  // Audio
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
]);

// Augment FastifyRequest with @fastify/multipart methods and our custom fields
interface MultipartRequest {
  isMultipart(): boolean;
  parts(): AsyncIterableIterator<MultipartFile | MultipartValue<string>>;
  uploadedFiles: ParsedFile[];
  parsedBody: Record<string, string>;
  [key: string]: any;
}

export type UploadedFileRequest = MultipartRequest;

@Injectable()
export class FileUploadInterceptor implements NestInterceptor {
  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<any>> {
    const req = context.switchToHttp().getRequest<MultipartRequest>();

    if (!req.isMultipart()) {
      throw new HttpException(
        'Request must be multipart/form-data',
        HttpStatus.BAD_REQUEST,
      );
    }

    const uploadedFiles: ParsedFile[] = [];
    const parsedBody: Record<string, string> = {};

    for await (const part of req.parts()) {
      if (part.type !== 'file') {
        parsedBody[part.fieldname] = (part as MultipartValue<string>).value;
        continue;
      }

      const filePart = part as MultipartFile;

      if (!ALLOWED_MIME_TYPES.has(filePart.mimetype)) {
        throw new HttpException(
          `Unsupported file type: ${filePart.mimetype}`,
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
      }

      const buffer = await filePart.toBuffer();

      if (buffer.byteLength > MAX_FILE_SIZE) {
        throw new HttpException(
          `File "${filePart.filename}" exceeds the 100 MB size limit`,
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
      }

      uploadedFiles.push({
        buffer,
        mimetype: filePart.mimetype,
        originalname: filePart.filename,
        size: buffer.byteLength,
        fieldname: filePart.fieldname,
      });
    }

    req.uploadedFiles = uploadedFiles;
    req.parsedBody = parsedBody;

    return next.handle();
  }
}
