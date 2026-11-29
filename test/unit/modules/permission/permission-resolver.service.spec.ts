import { Test, type TestingModule } from '@nestjs/testing';
import { AuthorityBundleScope } from '@generated-client';
import { PrismaService } from '@/prisma/prisma.service';
import { PermissionResolverService } from '@/modules/permission/permission-resolver.service';

describe('PermissionResolverService', () => {
  let moduleRef: TestingModule;
  let service: PermissionResolverService;
  let prisma: {
    client: {
      user: { findUnique: jest.Mock; findFirst: jest.Mock };
      authorityBundle: { findUnique: jest.Mock };
      authorityPermission: { findUnique: jest.Mock };
    };
  };

  beforeEach(async () => {
    prisma = {
      client: {
        user: { findUnique: jest.fn(), findFirst: jest.fn() },
        authorityBundle: { findUnique: jest.fn() },
        authorityPermission: { findUnique: jest.fn() },
      },
    };
    moduleRef = await Test.createTestingModule({
      providers: [
        PermissionResolverService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = moduleRef.get(PermissionResolverService);
  });

  afterEach(async () => {
    await moduleRef?.close();
  });

  it('checkAccess allows self read on system:users without bundle grant', async () => {
    prisma.client.user.findFirst.mockResolvedValue({ id: 'user-1' });
    const ok = await service.checkAccess(
      'user-1',
      'READER',
      'system:users',
      'read',
      { id: 'user-1' },
    );
    expect(ok).toBe(true);
    expect(prisma.client.user.findFirst).not.toHaveBeenCalled();
  });

  it('checkAccess allows self read when :id is referenceId', async () => {
    prisma.client.user.findFirst.mockResolvedValue({ id: 'user-1' });
    const ok = await service.checkAccess(
      'user-1',
      'READER',
      'system:users',
      'read',
      { id: 'REF-XYZ' },
    );
    expect(ok).toBe(true);
    expect(prisma.client.user.findFirst).toHaveBeenCalled();
  });

  it('checkAccess denies delete on self for system:users', async () => {
    prisma.client.user.findFirst.mockResolvedValue({ id: 'user-1' });
    prisma.client.user.findUnique.mockResolvedValue({
      authorityBundleId: 'b1',
      authorityBundle: { scopeType: AuthorityBundleScope.GLOBAL },
    });
    prisma.client.authorityBundle.findUnique.mockResolvedValue({
      slug: 'staff',
      name: 'STAFF',
    });
    prisma.client.authorityPermission.findUnique.mockResolvedValue(null);
    const ok = await service.checkAccess(
      'user-1',
      'READER',
      'system:users',
      'delete',
      { id: 'user-1' },
    );
    expect(ok).toBe(false);
  });

  it('checkAccess denies list on system:users without bundle grant', async () => {
    prisma.client.user.findUnique.mockResolvedValue({
      authorityBundleId: 'b1',
      authorityBundle: { scopeType: AuthorityBundleScope.GLOBAL },
    });
    prisma.client.authorityBundle.findUnique.mockResolvedValue({
      slug: 'staff',
      name: 'STAFF',
    });
    prisma.client.authorityPermission.findUnique.mockResolvedValue(null);
    const ok = await service.checkAccess(
      'user-1',
      'READER',
      'system:users',
      'list',
      {},
    );
    expect(ok).toBe(false);
  });
});
