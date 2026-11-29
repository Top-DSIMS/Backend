import { BadRequestException, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as path from 'path';

/** MIME types allowed for uploads (aligned with extension check below). */
const ALLOWED_MIMES = new Set([
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/csv',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/zip',
  'application/x-zip-compressed',
]);

/** For each MIME, acceptable file extensions (lowercase, with dot). */
const EXTENSIONS_BY_MIME: Record<string, readonly string[]> = {
  'application/pdf': ['.pdf'],
  'text/plain': ['.txt'],
  'text/csv': ['.csv'],
  'application/csv': ['.csv'],
  'application/msword': ['.doc'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': [
    '.docx',
  ],
  'application/vnd.ms-excel': ['.xls'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': [
    '.xlsx',
  ],
  'application/vnd.ms-powerpoint': ['.ppt'],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': [
    '.pptx',
  ],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/gif': ['.gif'],
  'image/webp': ['.webp'],
  'application/zip': ['.zip'],
  'application/x-zip-compressed': ['.zip'],
};

export interface ParsedFile {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
  fieldname: string;
}

@Injectable()
export class StorageUtilityService {
  /**
   * Rejects uploads with disallowed MIME types or extension / MIME mismatches.
   */
  validateUploadedFile(file: ParsedFile): void {
    const mime = (file.mimetype ?? '').trim().toLowerCase();
    if (!mime) {
      throw new BadRequestException('Unsupported file type');
    }
    if (!ALLOWED_MIMES.has(mime)) {
      throw new BadRequestException('Unsupported file type');
    }
    const ext = path.extname(file.originalname ?? '').toLowerCase();
    const allowedExts = EXTENSIONS_BY_MIME[mime];
    if (!ext || !allowedExts?.includes(ext)) {
      throw new BadRequestException('Unsupported file type');
    }
  }

  formatFileSize(bytes: number): string {
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;
    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }
    return `${Math.round(size)}${units[unitIndex].toLowerCase()}`;
  }

  generateFileName(file: ParsedFile): string {
    const id = randomUUID().slice(0, 8);
    const base = path
      .parse(file.originalname)
      .name.toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .replace(/-+/g, '')
      .replace(/^-|-$/g, '')
      .slice(0, 30);
    const ext = path.extname(file.originalname).toLowerCase();
    const sizeStr = this.formatFileSize(file.size);
    return `${base}-${id}-${sizeStr}${ext}`;
  }

  extractFileNameFromPath(filePath: string): string {
    return path.basename(filePath);
  }

  getFileExtension(fileName: string): string {
    return path.extname(fileName).toLowerCase();
  }

  isValidFileType(fileName: string, allowedExtensions: string[]): boolean {
    const extension = this.getFileExtension(fileName);
    return allowedExtensions.includes(extension);
  }

  getFileSizeInMB(bytes: number): number {
    return Math.round((bytes / (1024 * 1024)) * 100) / 100;
  }
}
