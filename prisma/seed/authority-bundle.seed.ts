import { AuthorityBundleScope, PrismaClient, Role } from '../generated/client';
import { RESOURCES, ACTIONS } from './permissions.seed';

type BundleDef = {
  name: string;
  slug: string;
  description: string;
  scopeType: AuthorityBundleScope;
  isSystem: boolean;
  permissions: Array<{ resource: string; actions: string[] }>;
};

const AUTHORITY_BUNDLES: BundleDef[] = [
  {
    name: 'SUPER_ADMIN',
    slug: 'super_admin',
    description: 'Full system access; no scope restriction.',
    scopeType: AuthorityBundleScope.GLOBAL,
    isSystem: true,
    permissions: RESOURCES.map((r) => ({
      resource: r.slug,
      actions: ACTIONS.map((a) => a.slug),
    })),
  },
  {
    name: 'PLATFORM_ADMIN',
    slug: 'platform_admin',
    description:
      'Administrators: users, roles, announcements, documents, approvals.',
    scopeType: AuthorityBundleScope.GLOBAL,
    isSystem: true,
    permissions: [
      { resource: 'enrollment:students', actions: ['read', 'list', 'update'] },
      { resource: 'organization:branches', actions: ['read', 'list'] },
      { resource: 'training:ratings', actions: ['read', 'list'] },
      {
        resource: 'system:users',
        actions: ['create', 'read', 'update', 'delete', 'list'],
      },
      {
        resource: 'system:roles',
        actions: ['read', 'list', 'create', 'update'],
      },
      {
        resource: 'system:announcements',
        actions: ['create', 'read', 'update', 'delete', 'list'],
      },
      { resource: 'system:settings', actions: ['read', 'update'] },
      { resource: 'system:audit-log', actions: ['read', 'list'] },
      {
        resource: 'approval:requests',
        actions: ['read', 'list', 'approve', 'reject'],
      },
      {
        resource: 'document:files',
        actions: ['create', 'read', 'update', 'list', 'upload', 'download'],
      },
      {
        resource: 'document:folders',
        actions: ['create', 'read', 'update', 'delete', 'list'],
      },
      {
        resource: 'notification:inbox',
        actions: ['read', 'list', 'create', 'update'],
      },
      { resource: 'page:admin', actions: ['read'] },
      {
        resource: 'report:dashboard',
        actions: ['read'],
      },
      {
        resource: 'report:runs',
        actions: ['create', 'read', 'list', 'export'],
      },
      {
        resource: 'report:schedules',
        actions: ['create', 'read', 'list', 'update', 'delete'],
      },
      {
        resource: 'transport-authority:submissions',
        actions: ['create', 'read', 'list', 'update', 'delete', 'export'],
      },
      {
        resource: 'fleet:vehicles',
        actions: [
          'create',
          'read',
          'update',
          'delete',
          'list',
          'assign',
          'upload',
          'export',
        ],
      },
      { resource: 'fleet:gps', actions: ['create', 'read', 'list'] },
      {
        resource: 'fuel:allocations',
        actions: ['create', 'read', 'update', 'list'],
      },
      {
        resource: 'fuel:topups',
        actions: ['read', 'list', 'approve', 'reject', 'update'],
      },
      { resource: 'fuel:expenses', actions: ['read', 'list'] },
      {
        resource: 'maintenance:records',
        actions: ['create', 'read', 'update', 'list', 'approve'],
      },
      {
        resource: 'safety:accidents',
        actions: ['read', 'list', 'update', 'approve'],
      },
      { resource: 'finance:settings', actions: ['read', 'update'] },
      {
        resource: 'finance:currency',
        actions: ['create', 'read', 'update', 'delete', 'list'],
      },
      {
        resource: 'finance:fee-rules',
        actions: ['create', 'read', 'update', 'delete', 'list'],
      },
      { resource: 'finance:providers', actions: ['read', 'update', 'list'] },
      { resource: 'finance:webhooks', actions: ['read', 'update', 'list'] },
      {
        resource: 'wallet:users',
        actions: ['create', 'read', 'update', 'list', 'export'],
      },
      {
        resource: 'wallet:platform',
        actions: ['read', 'update', 'list', 'export'],
      },
      {
        resource: 'invoice:admin',
        actions: ['read', 'list', 'update', 'delete'],
      },
      { resource: 'transaction:admin', actions: ['read', 'list'] },
      { resource: 'topup:admin', actions: ['read', 'list', 'update'] },
      {
        resource: 'payout:admin',
        actions: ['read', 'list', 'approve', 'reject', 'update'],
      },
      {
        resource: 'payout-bank:admin',
        actions: ['read', 'list', 'approve', 'reject', 'update'],
      },
      { resource: 'receipt:admin', actions: ['read', 'list'] },
      { resource: 'wallet-export:admin', actions: ['read', 'export'] },
      {
        resource: 'enrollment:enrollments',
        actions: ['create', 'read', 'list', 'update', 'approve'],
      },
      {
        resource: 'enrollment:documents',
        actions: [
          'create',
          'read',
          'list',
          'update',
          'approve',
          'reject',
          'upload',
        ],
      },
      {
        resource: 'enrollment:packages',
        actions: ['create', 'read', 'update', 'list'],
      },
      {
        resource: 'enrollment:walk-in',
        actions: ['create', 'read', 'list'],
      },
      {
        resource: 'enrollment:profile',
        actions: ['read', 'list', 'create', 'update'],
      },
      {
        resource: 'enrollment:classes',
        actions: ['create', 'read', 'list', 'update', 'assign'],
      },
      {
        resource: 'enrollment:promos',
        actions: ['create', 'read', 'list', 'update'],
      },
      {
        resource: 'enrollment:referrals',
        actions: ['read', 'list'],
      },
      {
        resource: 'enrollment:pricing',
        actions: ['create', 'read', 'update', 'list'],
      },
      {
        resource: 'enrollment:history',
        actions: ['read', 'list'],
      },
      {
        resource: 'learning:courses',
        actions: ['create', 'read', 'update', 'delete', 'list'],
      },
      {
        resource: 'learning:content',
        actions: ['create', 'read', 'update', 'delete', 'list'],
      },
      { resource: 'learning:progress', actions: ['read', 'list'] },
      {
        resource: 'learning:questions',
        actions: ['create', 'read', 'update', 'delete', 'list'],
      },
      {
        resource: 'learning:exams',
        actions: ['create', 'read', 'update', 'delete', 'list'],
      },
      { resource: 'learning:exam-attempts', actions: ['read', 'list'] },
      {
        resource: 'learning:checklists',
        actions: ['create', 'read', 'update', 'delete', 'list'],
      },
      {
        resource: 'learning:practical-assessments',
        actions: ['create', 'read', 'update', 'delete', 'list'],
      },
      {
        resource: 'learning:certificates',
        actions: ['create', 'read', 'update', 'list'],
      },
      {
        resource: 'learning:resources',
        actions: ['create', 'read', 'update', 'delete', 'list'],
      },
      {
        resource: 'training:trainers',
        actions: [
          'create',
          'read',
          'update',
          'delete',
          'list',
          'approve',
          'reject',
          'assign',
          'export',
        ],
      },
      {
        resource: 'training:schedules',
        actions: [
          'create',
          'read',
          'update',
          'delete',
          'list',
          'approve',
          'reject',
          'assign',
          'export',
        ],
      },
      {
        resource: 'training:attendance',
        actions: [
          'create',
          'read',
          'update',
          'delete',
          'list',
          'approve',
          'reject',
          'export',
        ],
      },
    ],
  },
  {
    name: 'STAFF',
    slug: 'staff',
    description: 'Default bundle for standard users.',
    scopeType: AuthorityBundleScope.GLOBAL,
    isSystem: true,
    permissions: [
      {
        resource: 'document:files',
        actions: [
          'read',
          'list',
          'download',
          'create',
          'update',
          'delete',
          'upload',
          'share',
        ],
      },
      {
        resource: 'document:folders',
        actions: ['read', 'list', 'create', 'update', 'delete'],
      },
      {
        resource: 'approval:requests',
        actions: ['read', 'list', 'create', 'update'],
      },
      { resource: 'system:announcements', actions: ['read', 'list'] },
      {
        resource: 'notification:inbox',
        actions: ['read', 'list', 'update', 'delete'],
      },
      {
        resource: 'wallet:own',
        actions: ['read', 'list', 'create', 'update', 'export'],
      },
      {
        resource: 'invoice:own',
        actions: ['read', 'list', 'create', 'update'],
      },
      { resource: 'transaction:own', actions: ['read', 'list', 'create'] },
      { resource: 'topup:own', actions: ['read', 'list', 'create'] },
      { resource: 'payout:own', actions: ['read', 'list', 'create'] },
      {
        resource: 'payout-bank:own',
        actions: ['read', 'list', 'create', 'update', 'delete'],
      },
      {
        resource: 'receipt:own',
        actions: ['read', 'list', 'create', 'download'],
      },
      {
        resource: 'wallet-sharing:own',
        actions: ['read', 'list', 'create', 'update', 'share'],
      },
      { resource: 'wallet-export:own', actions: ['read', 'export'] },
    ],
  },
  {
    name: 'APPROVAL_OFFICER',
    slug: 'approval_officer',
    description: 'Can review and decide approval requests.',
    scopeType: AuthorityBundleScope.GLOBAL,
    isSystem: true,
    permissions: [
      {
        resource: 'approval:requests',
        actions: ['read', 'list', 'approve', 'reject'],
      },
      { resource: 'document:files', actions: ['read', 'list'] },
    ],
  },
  {
    name: 'TRAINEE',
    slug: 'trainee',
    description: 'Self-service trainee: profile, enrollments, documents.',
    scopeType: AuthorityBundleScope.GLOBAL,
    isSystem: true,
    permissions: [
      { resource: 'training:ratings', actions: ['create'] },
      {
        resource: 'enrollment:profile',
        actions: ['read', 'update', 'create'],
      },
      {
        resource: 'enrollment:enrollments',
        actions: ['create', 'read', 'list'],
      },
      {
        resource: 'enrollment:documents',
        actions: ['create', 'read', 'list', 'upload'],
      },
      {
        resource: 'enrollment:packages',
        actions: ['read', 'list'],
      },
      {
        resource: 'enrollment:referrals',
        actions: ['create', 'read', 'list'],
      },
      {
        resource: 'enrollment:pricing',
        actions: ['read', 'list'],
      },
      {
        resource: 'enrollment:history',
        actions: ['read', 'list'],
      },
      {
        resource: 'invoice:own',
        actions: ['read', 'list', 'create', 'download'],
      },
      {
        resource: 'notification:inbox',
        actions: ['read', 'list', 'update'],
      },
      {
        resource: 'document:files',
        actions: ['create', 'read', 'list', 'upload', 'download'],
      },
      {
        resource: 'learning:courses',
        actions: ['read', 'list'],
      },
      {
        resource: 'learning:content',
        actions: ['read', 'list'],
      },
      {
        resource: 'learning:progress',
        actions: ['create', 'read', 'update', 'list'],
      },
      {
        resource: 'learning:questions',
        actions: ['read', 'list'],
      },
      {
        resource: 'learning:exams',
        actions: ['read', 'list'],
      },
      {
        resource: 'learning:exam-attempts',
        actions: ['create', 'read', 'update', 'list'],
      },
      {
        resource: 'learning:checklists',
        actions: ['read', 'list'],
      },
      {
        resource: 'learning:practical-assessments',
        actions: ['read', 'list'],
      },
      {
        resource: 'learning:certificates',
        actions: ['read', 'list'],
      },
      {
        resource: 'learning:resources',
        actions: ['read', 'list'],
      },
      {
        resource: 'training:schedules',
        actions: ['create', 'read', 'update', 'list'],
      },
      {
        resource: 'training:attendance',
        actions: ['create', 'read', 'list'],
      },
      {
        resource: 'report:dashboard',
        actions: ['read'],
      },
      { resource: 'system:announcements', actions: ['read', 'list'] },
    ],
  },
  {
    name: 'TRAINER',
    slug: 'trainer',
    description:
      'Driving instructor: manage assigned sessions, competency checklists, and practical driving assessments. LMS and exams are read-only.',
    scopeType: AuthorityBundleScope.GLOBAL,
    isSystem: true,
    permissions: [
      {
        resource: 'notification:inbox',
        actions: ['read', 'list', 'update'],
      },
      {
        resource: 'learning:courses',
        actions: ['read', 'list'],
      },
      {
        resource: 'learning:content',
        actions: ['read', 'list'],
      },
      {
        resource: 'learning:progress',
        actions: ['read', 'list'],
      },
      {
        resource: 'learning:questions',
        actions: ['read', 'list'],
      },
      {
        resource: 'learning:exams',
        actions: ['read', 'list'],
      },
      {
        resource: 'learning:exam-attempts',
        actions: ['read', 'list'],
      },
      {
        resource: 'learning:resources',
        actions: ['read', 'list'],
      },
      {
        resource: 'learning:checklists',
        actions: ['create', 'read', 'update', 'list'],
      },
      {
        resource: 'learning:practical-assessments',
        actions: ['create', 'read', 'update', 'list'],
      },
      {
        resource: 'training:trainers',
        actions: ['read', 'update', 'list', 'upload'],
      },
      {
        resource: 'training:schedules',
        actions: ['create', 'read', 'update', 'list'],
      },
      {
        resource: 'report:dashboard',
        actions: ['read'],
      },
      {
        resource: 'training:attendance',
        actions: ['create', 'read', 'update', 'list'],
      },
      { resource: 'fleet:gps', actions: ['create', 'read'] },
      { resource: 'fuel:allocations', actions: ['read', 'list'] },
      { resource: 'fuel:topups', actions: ['create', 'read', 'list'] },
      { resource: 'fuel:expenses', actions: ['create', 'read', 'list'] },
      { resource: 'safety:accidents', actions: ['create', 'read', 'list'] },
      { resource: 'system:announcements', actions: ['read', 'list'] },
    ],
  },
  {
    name: 'THEORY_TEACHER',
    slug: 'theory_teacher',
    description:
      'Theory teacher: upload LMS materials, author question bank items and mock exams, view learning/exam performance.',
    scopeType: AuthorityBundleScope.GLOBAL,
    isSystem: true,
    permissions: [
      {
        resource: 'notification:inbox',
        actions: ['read', 'list', 'update'],
      },
      {
        resource: 'learning:courses',
        actions: ['create', 'read', 'update', 'list'],
      },
      {
        resource: 'learning:content',
        actions: ['create', 'read', 'update', 'list'],
      },
      {
        resource: 'learning:resources',
        actions: ['create', 'read', 'update', 'list'],
      },
      {
        resource: 'learning:questions',
        actions: ['create', 'read', 'update', 'delete', 'list'],
      },
      {
        resource: 'learning:exams',
        actions: ['create', 'read', 'update', 'list'],
      },
      {
        resource: 'learning:progress',
        actions: ['read', 'list'],
      },
      {
        resource: 'learning:exam-attempts',
        actions: ['read', 'list'],
      },
      {
        resource: 'learning:certificates',
        actions: ['read', 'list'],
      },
      { resource: 'system:announcements', actions: ['read', 'list'] },
    ],
  },
  {
    name: 'REGISTRAR',
    slug: 'registrar',
    description: 'Front-desk registrar: walk-in, document review, activation.',
    scopeType: AuthorityBundleScope.GLOBAL,
    isSystem: true,
    permissions: [
      { resource: 'enrollment:students', actions: ['read', 'list', 'update'] },
      { resource: 'organization:branches', actions: ['read', 'list'] },
      {
        resource: 'enrollment:walk-in',
        actions: ['create', 'read', 'list'],
      },
      {
        resource: 'enrollment:enrollments',
        actions: ['create', 'read', 'list', 'update', 'approve'],
      },
      {
        resource: 'enrollment:documents',
        actions: [
          'create',
          'read',
          'list',
          'update',
          'approve',
          'reject',
          'upload',
        ],
      },
      {
        resource: 'enrollment:packages',
        actions: ['create', 'read', 'update', 'list'],
      },
      {
        resource: 'enrollment:profile',
        actions: ['read', 'list', 'create', 'update'],
      },
      {
        resource: 'enrollment:classes',
        actions: ['create', 'read', 'list', 'update', 'assign'],
      },
      {
        resource: 'enrollment:promos',
        actions: ['create', 'read', 'list', 'update'],
      },
      {
        resource: 'enrollment:referrals',
        actions: ['read', 'list'],
      },
      {
        resource: 'enrollment:pricing',
        actions: ['create', 'read', 'update', 'list'],
      },
      {
        resource: 'enrollment:history',
        actions: ['read', 'list'],
      },
      {
        resource: 'invoice:own',
        actions: ['create', 'read', 'list', 'update'],
      },
      {
        resource: 'invoice:admin',
        actions: ['create', 'read', 'list', 'update'],
      },
      {
        resource: 'document:files',
        actions: ['create', 'read', 'list', 'upload', 'download'],
      },
      {
        resource: 'notification:inbox',
        actions: ['read', 'list', 'create', 'update'],
      },
      {
        resource: 'system:users',
        actions: ['read', 'list'],
      },
      {
        resource: 'training:trainers',
        actions: [
          'create',
          'read',
          'update',
          'list',
          'approve',
          'reject',
          'assign',
          'upload',
          'export',
        ],
      },
      {
        resource: 'training:schedules',
        actions: [
          'create',
          'read',
          'update',
          'list',
          'approve',
          'reject',
          'assign',
          'export',
        ],
      },
      {
        resource: 'training:attendance',
        actions: ['read', 'update', 'list', 'approve', 'reject', 'export'],
      },
      {
        resource: 'report:dashboard',
        actions: ['read'],
      },
      {
        resource: 'report:runs',
        actions: ['create', 'read', 'list', 'export'],
      },
      {
        resource: 'transport-authority:submissions',
        actions: ['create', 'read', 'list', 'update', 'delete', 'export'],
      },
      {
        resource: 'fleet:vehicles',
        actions: [
          'create',
          'read',
          'update',
          'delete',
          'list',
          'assign',
          'upload',
          'export',
        ],
      },
      { resource: 'fleet:gps', actions: ['read', 'list'] },
      {
        resource: 'fuel:allocations',
        actions: ['create', 'read', 'update', 'list'],
      },
      {
        resource: 'fuel:topups',
        actions: ['read', 'list', 'approve', 'reject', 'update'],
      },
      { resource: 'fuel:expenses', actions: ['create', 'read', 'list'] },
      {
        resource: 'maintenance:records',
        actions: ['create', 'read', 'update', 'list', 'approve'],
      },
      {
        resource: 'safety:accidents',
        actions: ['read', 'list', 'update', 'approve'],
      },
      {
        resource: 'system:announcements',
        actions: ['create', 'read', 'update', 'list'],
      },
    ],
  },
  {
    name: 'MANAGEMENT',
    slug: 'management',
    description:
      'School management: monitor trainers, schedules, attendance, utilization, and performance reports.',
    scopeType: AuthorityBundleScope.GLOBAL,
    isSystem: true,
    permissions: [
      { resource: 'enrollment:students', actions: ['read', 'list', 'update'] },
      { resource: 'organization:branches', actions: ['read', 'list'] },
      { resource: 'training:ratings', actions: ['read', 'list'] },
      {
        resource: 'notification:inbox',
        actions: ['read', 'list', 'update'],
      },
      {
        resource: 'document:files',
        actions: ['read', 'list', 'download'],
      },
      {
        resource: 'training:trainers',
        actions: ['read', 'list', 'export'],
      },
      {
        resource: 'training:schedules',
        actions: ['read', 'list', 'export'],
      },
      {
        resource: 'training:attendance',
        actions: ['read', 'list', 'export'],
      },
      {
        resource: 'learning:progress',
        actions: ['read', 'list'],
      },
      {
        resource: 'learning:practical-assessments',
        actions: ['read', 'list'],
      },
      { resource: 'learning:exam-attempts', actions: ['read', 'list'] },
      {
        resource: 'system:announcements',
        actions: ['create', 'read', 'update', 'list'],
      },
      {
        resource: 'report:dashboard',
        actions: ['read'],
      },
      {
        resource: 'report:runs',
        actions: ['create', 'read', 'list', 'export'],
      },
      {
        resource: 'report:schedules',
        actions: ['create', 'read', 'list', 'update', 'delete'],
      },
      {
        resource: 'transport-authority:submissions',
        actions: ['read', 'list', 'export'],
      },
      { resource: 'fleet:vehicles', actions: ['read', 'list', 'export'] },
      { resource: 'fleet:gps', actions: ['read', 'list'] },
      { resource: 'fuel:allocations', actions: ['read', 'list'] },
      {
        resource: 'fuel:topups',
        actions: ['read', 'list', 'approve', 'reject'],
      },
      { resource: 'fuel:expenses', actions: ['read', 'list'] },
      { resource: 'maintenance:records', actions: ['read', 'list'] },
      {
        resource: 'safety:accidents',
        actions: ['read', 'list', 'update', 'approve'],
      },
      { resource: 'invoice:admin', actions: ['read', 'list'] },
    ],
  },
];

export async function seedAuthorityBundles(
  prisma: PrismaClient,
): Promise<Map<string, string>> {
  const bundleIdByName = new Map<string, string>();

  for (const def of AUTHORITY_BUNDLES) {
    const bundle = await prisma.authorityBundle.upsert({
      where: { name: def.name },
      update: {
        slug: def.slug,
        description: def.description,
        scopeType: def.scopeType,
        isSystem: def.isSystem,
      },
      create: {
        name: def.name,
        slug: def.slug,
        description: def.description,
        scopeType: def.scopeType,
        isSystem: def.isSystem,
      },
    });
    bundleIdByName.set(bundle.name, bundle.id);

    for (const perm of def.permissions) {
      for (const actionSlug of perm.actions) {
        await prisma.authorityPermission.upsert({
          where: {
            authorityBundleId_resourceSlug_actionSlug: {
              authorityBundleId: bundle.id,
              resourceSlug: perm.resource,
              actionSlug,
            },
          },
          update: {},
          create: {
            authorityBundleId: bundle.id,
            resourceSlug: perm.resource,
            actionSlug,
          },
        });
      }
    }
    console.log(
      `  ✔ Authority bundle "${def.name}" (${def.scopeType}) — ${def.permissions.reduce((n, p) => n + p.actions.length, 0)} permissions.`,
    );
  }

  return bundleIdByName;
}

/** Map existing users by Role to an AuthorityBundle. Call after seedAuthorityBundles. */
export async function mapUsersToAuthorityBundles(
  prisma: PrismaClient,
  bundleIdByName: Map<string, string>,
): Promise<void> {
  const superAdminBundleId = bundleIdByName.get('SUPER_ADMIN');
  const platformAdminBundleId = bundleIdByName.get('PLATFORM_ADMIN');
  const staffBundleId = bundleIdByName.get('STAFF');

  if (!superAdminBundleId || !platformAdminBundleId || !staffBundleId) {
    throw new Error(
      'Authority bundles SUPER_ADMIN, PLATFORM_ADMIN, STAFF must exist.',
    );
  }

  const superAdmins = await prisma.user.updateMany({
    where: { role: Role.SUPER_ADMIN },
    data: { authorityBundleId: superAdminBundleId },
  });
  const admins = await prisma.user.updateMany({
    where: { role: Role.ADMIN },
    data: { authorityBundleId: platformAdminBundleId },
  });
  // Someone with a student profile must never become staff by default.
  const traineeBundleId = bundleIdByName.get('TRAINEE');
  if (traineeBundleId) {
    await prisma.user.updateMany({
      where: {
        role: Role.USER,
        authorityBundleId: null,
        traineeProfile: { isNot: null },
      },
      data: { authorityBundleId: traineeBundleId },
    });
  }
  const users = await prisma.user.updateMany({
    where: {
      role: Role.USER,
      authorityBundleId: null,
      traineeProfile: { is: null },
    },
    data: { authorityBundleId: staffBundleId },
  });

  console.log(
    `  ✔ Users mapped to bundles: SUPER_ADMIN=${superAdmins.count}, ADMIN=${admins.count}, USER(default)=${users.count}.`,
  );
}
