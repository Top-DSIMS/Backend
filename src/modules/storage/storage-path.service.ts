import { Injectable } from '@nestjs/common';

@Injectable()
export class StoragePathService {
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
