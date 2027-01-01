import {
  resolveSuperAdminCredentials,
  seedSuperAdmin,
} from '../../../../prisma/seed/super-admin.seed';
import { auth } from '@/auth/auth.config';

jest.mock('@/auth/auth.config', () => ({
  auth: { api: { signUpEmail: jest.fn() } },
}));

const signUpEmail = auth.api.signUpEmail as unknown as jest.Mock;

describe('resolveSuperAdminCredentials', () => {
  const production = { NODE_ENV: 'production' };

  it.each([
    [{}],
    [{ SUPER_ADMIN_EMAIL: 'a@example.test' }],
    [{ SUPER_ADMIN_PASSWORD: 'a-long-unique-value' }],
    [
      {
        SUPER_ADMIN_EMAIL: 'a@example.test',
        SUPER_ADMIN_PASSWORD: 'SuperAdmin@123',
      },
    ],
    [{ SUPER_ADMIN_EMAIL: 'a@example.test', SUPER_ADMIN_PASSWORD: 'short' }],
  ])('refuses missing or weak credentials in production', (env) => {
    expect(() =>
      resolveSuperAdminCredentials({ ...production, ...env }),
    ).toThrow(/SUPER_ADMIN_PASSWORD/);
  });

  it('normalizes the address like Better Auth does', () => {
    expect(
      resolveSuperAdminCredentials({
        ...production,
        SUPER_ADMIN_EMAIL: ' Owner@Example.test ',
        SUPER_ADMIN_PASSWORD: 'a-long-unique-value',
      }).email,
    ).toBe('owner@example.test');
  });

  it('keeps the development defaults outside production', () => {
    expect(
      resolveSuperAdminCredentials({ NODE_ENV: 'development' }).email,
    ).toBe('superadmin@top-ds-ims.local');
  });
});

describe('seedSuperAdmin', () => {
  it('never changes an existing account', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation();
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({ role: 'USER' }),
        update: jest.fn(),
      },
    };
    await seedSuperAdmin(prisma as never);
    expect(signUpEmail).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('not changed'));
    warn.mockRestore();
  });
});
