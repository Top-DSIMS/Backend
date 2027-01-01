import { BadRequestException, Injectable } from '@nestjs/common';

/** One path segment: no separators and no dots, so it cannot leave the folder. */
const SAFE_SEGMENT = /^[A-Za-z0-9_-]{1,128}$/;

@Injectable()
export class StoragePathService {
  /** Request-supplied segments reach the file system, so reject anything else. */
  private static assertSafeSegments(...segments: string[]): void {
    if (!segments.every((segment) => SAFE_SEGMENT.test(segment ?? ''))) {
      throw new BadRequestException(
        'entityType, entityId and category may contain only letters, digits, "-" and "_"',
      );
    }
  }

  /**
   * Organized path: {year}/documents/{entityType}/{entityId}/{category}/{filename}
   * e.g. 2025/documents/Project/abc-123/attachments/report-xyz-12kb.pdf
   */
  static generateUploadPath(
    entityType: string,
    entityId: string,
    category: string,
    filename: string,
  ): string {
    this.assertSafeSegments(entityType, entityId, category);
    const year = new Date().getFullYear();
    return `${year}/documents/${entityType}/${entityId}/${category}/${filename}`;
  }

  static generateSimplePath(folder: string, filename: string): string {
    return `${folder}/${filename}`;
  }

  static parseUploadPath(uploadPath: string): {
    year: string;
    entityType: string;
    entityId: string;
    category: string;
    filename: string;
  } {
    const parts = uploadPath.split('/');
    if (parts.length < 6) throw new Error('Invalid upload path format');
    return {
      year: parts[0],
      entityType: parts[2],
      entityId: parts[3],
      category: parts[4],
      filename: parts[5],
    };
  }

  static isValidOrganizedPath(p: string): boolean {
    const parts = p.split('/');
    return (
      parts.length >= 6 && parts[1] === 'documents' && /^\d{4}$/.test(parts[0])
    );
  }
}
