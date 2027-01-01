import { ForbiddenException } from '@nestjs/common';

jest.mock('@/auth/auth.service', () => ({ AuthService: class {} }));

import { AdminUserService } from '@/modules/admin/admin-user.service';

describe('administering an account', () => {
  const write = jest.fn().mockResolvedValue({ id: 'u1' });
  const service = new AdminUserService(
    {} as never,
    {
      findById: jest
        .fn()
        .mockResolvedValue({ id: 'u1', deletedAt: new Date() }),
      updateStatus: write,
    } as never,
    {
      findUserById: jest.fn().mockResolvedValue({ id: 'u1' }),
      updateUserRole: write,
      verifyUserEmail: write,
      restoreUser: write,
    } as never,
    { assignUserRole: write } as never,
    {} as never,
  );
  const operations: Array<[string, (actor: never) => Promise<unknown>]> = [
    ['role', (actor) => service.updateRole('u1', 'ADMIN' as never, actor)],
    ['custom roles', (actor) => service.bulkAssignRoles('u1', ['r1'], actor)],
    [
      'status',
      (actor) =>
        service.updateStatus('u1', { status: 'ACTIVE' } as never, actor),
    ],
    ['email verification', (actor) => service.verifyUserEmail('u1', actor)],
    ['restoring', (actor) => service.restoreUser('u1', actor)],
  ];

  beforeEach(() => write.mockClear());

  it.each(operations)(
    'refuses %s to non-admins, even on their own account',
    async (_name, run) => {
      await expect(run({ id: 'u1', role: 'USER' } as never)).rejects.toThrow(
        ForbiddenException,
      );
      expect(write).not.toHaveBeenCalled();
    },
  );

  it.each(operations)('allows %s to an admin', async (_name, run) => {
    await run({ id: 'a1', role: 'ADMIN' } as never);
    expect(write).toHaveBeenCalledTimes(1);
  });
});
