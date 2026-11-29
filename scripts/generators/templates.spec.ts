import * as path from 'node:path';
import { loadParsedModel } from './prisma-parser';
import { buildGenContext, getGeneratedFiles } from './templates';

const repoRoot = path.join(__dirname, '../..');

describe('getGeneratedFiles (Swagger + relations)', () => {
  it('emits response, paginated, and summary DTO paths for Address (User FK)', () => {
    const parsed = loadParsedModel(repoRoot, 'Address');
    const ctx = buildGenContext(parsed, {}, repoRoot);
    const files = getGeneratedFiles(ctx);
    const keys = Object.keys(files);

    expect(keys.some((k) => k.endsWith('/dto/address-response.dto.ts'))).toBe(
      true,
    );
    expect(
      keys.some((k) => k.endsWith('/dto/address-paginated-response.dto.ts')),
    ).toBe(true);
    expect(keys.some((k) => k.endsWith('/dto/user-summary.dto.ts'))).toBe(true);

    const repo = files['src/modules/address/address.repository.ts']!;
    expect(repo).toContain('addressToOneRelationInclude');
    expect(repo).toContain('user: true');

    const ctrl = files['src/modules/address/controller/address.controller.ts']!;
    expect(ctrl).toContain('@ApiExtraModels(');
    expect(ctrl).toContain('AddressPaginatedResponseDto');
    expect(ctrl).toContain('AddressResponseDto');
  });

  it('includes publisher relation and User summary for Announcement', () => {
    const parsed = loadParsedModel(repoRoot, 'Announcement');
    const ctx = buildGenContext(parsed, {}, repoRoot);
    const files = getGeneratedFiles(ctx);

    const repo = files['src/modules/announcement/announcement.repository.ts']!;
    expect(repo).toContain('publisher: true');

    expect(
      files['src/modules/announcement/dto/user-summary.dto.ts'],
    ).toBeDefined();
    expect(
      files['src/modules/announcement/dto/announcement-response.dto.ts'],
    ).toMatch(/UserSummaryDto/);
    expect(
      files['src/modules/announcement/dto/announcement-response.dto.ts'],
    ).toMatch(/publisher\?\:/);

    const adminCtrl =
      files[
        'src/modules/announcement/controller/admin-announcement.controller.ts'
      ]!;
    expect(adminCtrl).toContain('@ApiExtraModels(');
    expect(adminCtrl).toContain('AnnouncementPaginatedResponseDto');
  });
});
