import { ForbiddenException } from '@nestjs/common';

jest.mock('@/auth/auth.service', () => ({ AuthService: class {} }));

import { AdminService } from '@/modules/admin/admin.service';
import { AdminUserService } from '@/modules/admin/admin-user.service';
import { TrainerService } from '@/modules/practical-training/trainers/trainer.service';

const actor = (role?: string) => ({ id: 'actor', role }) as never;
const account = {
  name: 'New Staff',
  email: 's@example.test',
  password: 'x'.repeat(8),
};

describe('staff account creation', () => {
  const setup = () => {
    const auth = {
      signUpEmail: jest
        .fn()
        .mockResolvedValue({ data: { user: { id: 'u1' } } }),
    };
    const users = { findById: jest.fn().mockResolvedValue({ id: 'u1' }) };
    const repo = {
      findBundleBySlug: jest.fn(async (slug: string) => ({ id: `b-${slug}` })),
      grantStaffRole: jest.fn(),
      verifyUserEmail: jest.fn(),
    };
    const service = new AdminUserService(
      auth as never,
      users as never,
      repo as never,
      {} as never,
      {} as never,
    );
    return { service, auth, repo };
  };

  it.each(['USER', undefined, 'admin', ''])(
    'refuses a caller whose role is %p, whatever their permissions',
    async (role) => {
      const { service, auth } = setup();
      await expect(
        service.createUser(account as never, actor(role)),
      ).rejects.toThrow(ForbiddenException);
      expect(auth.signUpEmail).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['ADMIN', undefined, 'USER', 'b-staff'],
    ['ADMIN', 'ADMIN', 'ADMIN', 'b-platform_admin'],
    ['SUPER_ADMIN', 'SUPER_ADMIN', 'SUPER_ADMIN', 'b-super_admin'],
  ])('%s creating %p grants %s with %s', async (who, role, granted, bundle) => {
    const { service, repo } = setup();
    await service.createUser({ ...account, role } as never, actor(who));
    expect(repo.grantStaffRole).toHaveBeenCalledWith('u1', granted, bundle);
  });

  it.each(['registrar', 'management', 'trainer', 'theory_teacher'])(
    'grants the chosen staff role %s without a system role',
    async (staffRole) => {
      const { service, repo } = setup();
      await service.createUser(
        { ...account, staffRole } as never,
        actor('ADMIN'),
      );
      expect(repo.grantStaffRole).toHaveBeenCalledWith(
        'u1',
        'USER',
        `b-${staffRole}`,
      );
    },
  );

  it('refuses a staff role together with an admin role', async () => {
    const { service, auth } = setup();
    await expect(
      service.createUser(
        { ...account, role: 'ADMIN', staffRole: 'registrar' } as never,
        actor('ADMIN'),
      ),
    ).rejects.toThrow('cannot be combined');
    expect(auth.signUpEmail).not.toHaveBeenCalled();
  });

  it('only a super admin creates a super admin', async () => {
    const { service, auth } = setup();
    await expect(
      service.createUser(
        { ...account, role: 'SUPER_ADMIN' } as never,
        actor('ADMIN'),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(auth.signUpEmail).not.toHaveBeenCalled();
  });

  it('creates nothing when the staff bundle is missing', async () => {
    const { service, auth, repo } = setup();
    repo.findBundleBySlug.mockResolvedValue(null as never);
    await expect(
      service.createUser(account as never, actor('ADMIN')),
    ).rejects.toThrow('missing');
    expect(auth.signUpEmail).not.toHaveBeenCalled();
  });

  it('guards promotion to admin', async () => {
    const create = jest.fn();
    const service = new AdminService({ create } as never, {} as never);
    await expect(service.create('u1', false, actor('USER'))).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.create('u1', true, actor('ADMIN'))).rejects.toThrow(
      ForbiddenException,
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('a registrar cannot create a new account through trainer registration', async () => {
    const service = Object.create(TrainerService.prototype) as TrainerService;
    await expect(
      service.registerTrainer({ email: 't@example.test' } as never, {
        role: 'USER',
      }),
    ).rejects.toThrow('Only an admin can create a new trainer account');
  });
});
