import {
  PrismaClient,
  Role,
  UserStatus,
  UserPresence,
  UserAvailabilityStatus,
} from '../generated/client';
import { generateReferenceId } from '../../src/utils/reference-id';
import { auth } from '../../src/auth/auth.config';

export async function seedSuperAdmin(prisma: PrismaClient): Promise<void> {
  const email = process.env.SUPER_ADMIN_EMAIL ?? 'superadmin@top-ds-ims.local';
  const password = process.env.SUPER_ADMIN_PASSWORD ?? 'SuperAdmin@123';

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`  ↳ Super admin already exists (${email}), skipping.`);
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

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { email: true, referenceId: true },
  });

  console.log(
    `  ✔ Super admin created: ${user.email} (id: ${userId}, ref: ${user.referenceId})`,
  );
}
