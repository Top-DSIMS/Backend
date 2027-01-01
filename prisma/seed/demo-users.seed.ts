import {
  PrismaClient,
  Role,
  UserStatus,
  UserPresence,
  UserAvailabilityStatus,
} from '../generated/client';
import { generateReferenceId } from '../../src/utils/reference-id';
import { auth } from '../../src/auth/auth.config';

interface DemoUserDef {
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  isAdmin?: boolean;
  customRoleSlug?: string;
  authorityBundleName?: string;
}

const DEMO_USERS: DemoUserDef[] = [
  {
    email: 'admin@top-ds-ims.local',
    firstName: 'Alex',
    lastName: 'Admin',
    role: Role.ADMIN,
    isAdmin: true,
    customRoleSlug: 'custom:admin',
  },
  {
    email: 'pm@top-ds-ims.local',
    firstName: 'Patricia',
    lastName: 'Manager',
    role: Role.USER,
    customRoleSlug: 'custom:project-manager',
  },
  {
    email: 'dev1@top-ds-ims.local',
    firstName: 'David',
    lastName: 'Developer',
    role: Role.USER,
    customRoleSlug: 'custom:team-member',
  },
  {
    email: 'dev2@top-ds-ims.local',
    firstName: 'Sara',
    lastName: 'Engineer',
    role: Role.USER,
    customRoleSlug: 'custom:team-member',
  },
  {
    email: 'viewer@top-ds-ims.local',
    firstName: 'Victor',
    lastName: 'Viewer',
    role: Role.USER,
    customRoleSlug: 'custom:viewer',
  },
  {
    email: 'theory@top-ds-ims.local',
    firstName: 'Tigist',
    lastName: 'Teacher',
    role: Role.USER,
    authorityBundleName: 'THEORY_TEACHER',
  },
];

const DEFAULT_PASSWORD = 'Demo@12345';

export async function seedDemoUsers(prisma: PrismaClient): Promise<void> {
  for (const def of DEMO_USERS) {
    const existing = await prisma.user.findUnique({
      where: { email: def.email },
    });
    if (existing) {
      console.log(`  ↳ Demo user "${def.email}" already exists, skipping.`);
      continue;
    }

    // Use Better Auth's own sign-up so it creates both the `user` row AND the
    // `account` (credential) row with a correctly hashed password.
    const result = await auth.api.signUpEmail({
      body: {
        email: def.email,
        password: DEFAULT_PASSWORD,
        name: `${def.firstName} ${def.lastName}`,
      },
    });

    const userId = result.user.id;
    const adminReferenceId = def.isAdmin
      ? await generateReferenceId(prisma, 'admin', 'ADM')
      : null;

    // Patch the fields that Better Auth's signUpEmail doesn't set.
    await prisma.user.update({
      where: { id: userId },
      data: {
        firstName: def.firstName,
        lastName: def.lastName,
        role: def.role,
        status: UserStatus.ACTIVE,
        isEmailVerified: true,
        onboardingCompleted: true,
        presence: UserPresence.OFFLINE,
        availabilityStatus: UserAvailabilityStatus.ACTIVE,
        ...(def.isAdmin && {
          admin: {
            create: {
              referenceId: adminReferenceId!,
              isSuperAdmin: false,
            },
          },
        }),
      },
    });

    // Assign custom role if specified
    if (def.customRoleSlug) {
      const customRole = await prisma.customRole.findUnique({
        where: { slug: def.customRoleSlug },
      });
      if (customRole) {
        await prisma.userCustomRole.create({
          data: { userId, customRoleId: customRole.id },
        });
      }
    }

    // New accounts start as students, so every demo user needs its bundle set.
    const bundle = await prisma.authorityBundle.findUniqueOrThrow({
      where: {
        name:
          def.authorityBundleName ?? (def.isAdmin ? 'PLATFORM_ADMIN' : 'STAFF'),
      },
      select: { id: true },
    });
    await prisma.user.update({
      where: { id: userId },
      data: { authorityBundleId: bundle.id },
    });

    console.log(
      `  ✔ Demo user created: ${def.email} [${def.role}${def.customRoleSlug ? ` / ${def.customRoleSlug}` : ''}${def.authorityBundleName ? ` / ${def.authorityBundleName}` : ''}]`,
    );
  }
}
