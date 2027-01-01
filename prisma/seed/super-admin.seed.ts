import {
  PrismaClient,
  Role,
  UserStatus,
  UserPresence,
  UserAvailabilityStatus,
} from '../generated/client';
import { generateReferenceId } from '../../src/utils/reference-id';
import { auth } from '../../src/auth/auth.config';

const DEV_EMAIL = 'superadmin@top-ds-ims.local';
const DEV_PASSWORD = 'SuperAdmin@123';
const MIN_PRODUCTION_PASSWORD_LENGTH = 12;

/**
 * The development defaults are public (they are in this repository), so
 * production must name its own account.
 */
export function resolveSuperAdminCredentials(env: NodeJS.ProcessEnv): {
  email: string;
  password: string;
} {
  // Better Auth stores addresses in lower case; a lookup must match that.
  const email = env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const password = env.SUPER_ADMIN_PASSWORD;
  if (env.NODE_ENV !== 'production') {
    return { email: email || DEV_EMAIL, password: password || DEV_PASSWORD };
  }
  if (!email || !password) {
    throw new Error(
      'Set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD before seeding production.',
    );
  }
  if (
    password === DEV_PASSWORD ||
    password.length < MIN_PRODUCTION_PASSWORD_LENGTH
  ) {
    throw new Error(
      `SUPER_ADMIN_PASSWORD must have at least ${MIN_PRODUCTION_PASSWORD_LENGTH} characters and must not be the development default.`,
    );
  }
  return { email, password };
}

export async function seedSuperAdmin(prisma: PrismaClient): Promise<void> {
  if (
    process.env.NODE_ENV === 'production' &&
    !process.env.SUPER_ADMIN_PASSWORD &&
    (await prisma.user.count({ where: { role: Role.SUPER_ADMIN } })) > 0
  ) {
    console.log('  ↳ A super admin already exists, skipping.');
    return;
  }
  const { email, password } = resolveSuperAdminCredentials(process.env);

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { role: true },
  });
  if (existing) {
    if (existing.role === Role.SUPER_ADMIN) {
      console.log('  ↳ Super admin already exists, skipping.');
    } else {
      console.warn(
        `  ⚠ SUPER_ADMIN_EMAIL belongs to an existing ${existing.role} account. It was not changed and no super admin was created.`,
      );
    }
    return;
  }

  // Use Better Auth's own sign-up so it creates both the `user` row AND the
  // `account` (credential) row with a correctly hashed password.
  const result = await auth.api.signUpEmail({
    body: { email, password, name: 'Super Admin' },
  });

  const userId = result.user.id;
  const adminReferenceId = await generateReferenceId(prisma, 'admin', 'ADM');

  // Patch the fields that Better Auth's signUpEmail doesn't set.
  await prisma.user.update({
    where: { id: userId },
    data: {
      role: Role.SUPER_ADMIN,
      status: UserStatus.ACTIVE,
      isEmailVerified: true,
      onboardingCompleted: true,
      presence: UserPresence.OFFLINE,
      availabilityStatus: UserAvailabilityStatus.ACTIVE,
      admin: {
        create: {
          referenceId: adminReferenceId,
          isSuperAdmin: true,
        },
      },
    },
  });

  console.log(
    `  ✔ Super admin created (id: ${userId}, ref: ${adminReferenceId})`,
  );
}
