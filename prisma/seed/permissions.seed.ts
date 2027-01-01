import {
  CustomRoleScope,
  PermissionScope,
  PrismaClient,
} from '../generated/client';

// ─── Resource definitions (exported for authority-bundle seed) ─────────────────
export const RESOURCES: Array<{
  slug: string;
  name: string;
  category: string;
  description: string;
  scope: PermissionScope;
}> = [
  {
    slug: 'system:settings',
    name: 'System Settings',
    category: 'system',
    description: 'System-wide settings',
    scope: PermissionScope.both,
  },
  {
    slug: 'system:audit-log',
    name: 'Audit Log',
    category: 'system',
    description: 'Audit log access',
    scope: PermissionScope.both,
  },
  {
    slug: 'system:users',
    name: 'Users',
    category: 'system',
    description: 'User management',
    scope: PermissionScope.both,
  },
  {
    slug: 'system:roles',
    name: 'Roles',
    category: 'system',
    description: 'Role & permission management',
    scope: PermissionScope.both,
  },
  {
    slug: 'system:announcements',
    name: 'Announcements',
    category: 'system',
    description: 'Global announcements',
    scope: PermissionScope.both,
  },
  {
    slug: 'document:files',
    name: 'Document Files',
    category: 'feature',
    description: 'Document files',
    scope: PermissionScope.both,
  },
  {
    slug: 'document:folders',
    name: 'Document Folders',
    category: 'feature',
    description: 'Document folders',
    scope: PermissionScope.both,
  },
  {
    slug: 'approval:requests',
    name: 'Approval Requests',
    category: 'feature',
    description: 'Approval requests',
    scope: PermissionScope.both,
  },
  {
    slug: 'notification:inbox',
    name: 'Notification Inbox',
    category: 'feature',
    description: 'Notification inbox',
    scope: PermissionScope.both,
  },
  {
    slug: 'enrollment:enrollments',
    name: 'Enrollments',
    category: 'enrollment',
    description: 'Trainee enrollments (online and walk-in)',
    scope: PermissionScope.both,
  },
  {
    slug: 'enrollment:documents',
    name: 'Enrollment Documents',
    category: 'enrollment',
    description: 'Enrollment eligibility documents review',
    scope: PermissionScope.both,
  },
  {
    slug: 'enrollment:packages',
    name: 'Training Packages',
    category: 'enrollment',
    description: 'Browse training packages catalog',
    scope: PermissionScope.both,
  },
  {
    slug: 'enrollment:walk-in',
    name: 'Walk-in Enrollment',
    category: 'enrollment',
    description: 'Registrar desk walk-in registration',
    scope: PermissionScope.both,
  },
  {
    slug: 'enrollment:profile',
    name: 'Trainee Profile',
    category: 'enrollment',
    description: 'Trainee onboarding profile',
    scope: PermissionScope.both,
  },
  {
    slug: 'enrollment:students',
    name: 'Student Records',
    category: 'enrollment',
    description: 'Staff view and correction of student personal details',
    scope: PermissionScope.both,
  },
  {
    slug: 'organization:branches',
    name: 'Branches & Yards',
    category: 'organization',
    description: 'Branch and training yard directory',
    scope: PermissionScope.both,
  },
  {
    slug: 'training:ratings',
    name: 'Practical Training — Ratings',
    category: 'training',
    description: 'Trainee ratings of trainers (read by Management only)',
    scope: PermissionScope.both,
  },
  {
    slug: 'enrollment:classes',
    name: 'Training Classes',
    category: 'enrollment',
    description: 'Class formation with a maximum of 25 students',
    scope: PermissionScope.both,
  },
  {
    slug: 'enrollment:promos',
    name: 'Promo Codes',
    category: 'enrollment',
    description: 'Enrollment promotional codes',
    scope: PermissionScope.both,
  },
  {
    slug: 'enrollment:referrals',
    name: 'Referral Invitations',
    category: 'enrollment',
    description: 'Student referral invitation codes',
    scope: PermissionScope.both,
  },
  {
    slug: 'enrollment:pricing',
    name: 'Enrollment Pricing',
    category: 'enrollment',
    description: 'Dynamic pricing quotes for enrollment',
    scope: PermissionScope.both,
  },
  {
    slug: 'enrollment:history',
    name: 'Enrollment History',
    category: 'enrollment',
    description: 'Registration and enrollment status history',
    scope: PermissionScope.both,
  },
  {
    slug: 'learning:courses',
    name: 'Learning Courses',
    category: 'learning',
    description: 'LMS courses, publication status, and course catalog',
    scope: PermissionScope.both,
  },
  {
    slug: 'learning:content',
    name: 'Learning Content',
    category: 'learning',
    description: 'LMS modules and lessons under a course',
    scope: PermissionScope.both,
  },
  {
    slug: 'learning:progress',
    name: 'Learning Progress',
    category: 'learning',
    description: 'Trainee lesson progress and course completion',
    scope: PermissionScope.both,
  },
  {
    slug: 'learning:questions',
    name: 'Learning Question Bank',
    category: 'learning',
    description: 'Mock exam question bank and options',
    scope: PermissionScope.both,
  },
  {
    slug: 'learning:exams',
    name: 'Learning Exams',
    category: 'learning',
    description: 'Mock exam definitions and publication status',
    scope: PermissionScope.both,
  },
  {
    slug: 'learning:exam-attempts',
    name: 'Learning Exam Attempts',
    category: 'learning',
    description: 'Trainee mock exam attempts, submissions, and results',
    scope: PermissionScope.both,
  },
  {
    slug: 'learning:checklists',
    name: 'Learning Competency Checklists',
    category: 'learning',
    description: 'Practical driving competency checklists and skill items',
    scope: PermissionScope.both,
  },
  {
    slug: 'learning:practical-assessments',
    name: 'Learning Practical Assessments',
    category: 'learning',
    description: 'Trainer practical driving assessments and competency scores',
    scope: PermissionScope.both,
  },
  {
    slug: 'learning:certificates',
    name: 'Learning Certificates',
    category: 'learning',
    description:
      'Digital certificate issuance, retrieval, revocation, and QR access',
    scope: PermissionScope.both,
  },
  {
    slug: 'learning:resources',
    name: 'Learning Resources',
    category: 'learning',
    description: 'Intro cards, theory tips, and downloadable library materials',
    scope: PermissionScope.both,
  },
  {
    slug: 'training:trainers',
    name: 'Practical Training — Trainers',
    category: 'training',
    description:
      'Trainer profiles, license/qualification documents, availability, vehicle assignments, and performance',
    scope: PermissionScope.both,
  },
  {
    slug: 'training:schedules',
    name: 'Practical Training — Schedules',
    category: 'training',
    description:
      'Practical training sessions, assignments, auto-matching, rescheduling, cancellations, waitlist, and vehicle replacements',
    scope: PermissionScope.both,
  },
  {
    slug: 'training:attendance',
    name: 'Practical Training — Attendance',
    category: 'training',
    description:
      'QR attendance generation/scanning, check-in/out, GPS verification, early termination, corrections, and reports',
    scope: PermissionScope.both,
  },
  {
    slug: 'report:dashboard',
    name: 'Reports — Management Dashboard',
    category: 'report',
    description:
      'Management, registrar, trainer, and student dashboard aggregates',
    scope: PermissionScope.both,
  },
  {
    slug: 'report:runs',
    name: 'Reports — Report Runs',
    category: 'report',
    description: 'Run and view reports',
    scope: PermissionScope.both,
  },
  {
    slug: 'report:schedules',
    name: 'Reports — Report Schedules',
    category: 'report',
    description: 'Create, update, and delete scheduled report delivery',
    scope: PermissionScope.both,
  },
  {
    slug: 'transport-authority:submissions',
    name: 'Transport Authority — Submissions',
    category: 'transport-authority',
    description:
      'Qualified student lists, submissions, and national exam results',
    scope: PermissionScope.both,
  },
  {
    slug: 'fleet:vehicles',
    name: 'Fleet — Vehicles',
    category: 'fleet',
    description:
      'Training vehicle registration, assignment, documents, and utilization',
    scope: PermissionScope.both,
  },
  {
    slug: 'fleet:gps',
    name: 'Fleet — GPS',
    category: 'fleet',
    description: 'Vehicle GPS tracking pings and live locations',
    scope: PermissionScope.both,
  },
  {
    slug: 'fuel:allocations',
    name: 'Fuel — Weekly Allocations',
    category: 'fuel',
    description: 'Weekly Telebirr fuel allocations, balances, and expenditure',
    scope: PermissionScope.both,
  },
  {
    slug: 'fuel:topups',
    name: 'Fuel — Additional Requests',
    category: 'fuel',
    description: 'Trainer additional fuel requests and approvals',
    scope: PermissionScope.both,
  },
  {
    slug: 'fuel:expenses',
    name: 'Fuel — Expenses',
    category: 'fuel',
    description: 'Fuel expenditure records by trainer and vehicle',
    scope: PermissionScope.both,
  },
  {
    slug: 'maintenance:records',
    name: 'Maintenance — Records',
    category: 'maintenance',
    description: 'Work orders, maintenance history, reminders, and clearance',
    scope: PermissionScope.both,
  },
  {
    slug: 'safety:accidents',
    name: 'Safety — Accidents',
    category: 'safety',
    description: 'Accident reports, investigation status, and vehicle holds',
    scope: PermissionScope.both,
  },
  {
    slug: 'page:admin',
    name: 'Admin Panel',
    category: 'page',
    description: 'Admin panel page',
    scope: PermissionScope.ui,
  },
  {
    slug: 'finance:settings',
    name: 'Financial Settings',
    category: 'finance',
    description: 'Singleton financial / wallet configuration',
    scope: PermissionScope.both,
  },
  {
    slug: 'finance:currency',
    name: 'Currencies & FX',
    category: 'finance',
    description: 'Manage currencies and exchange rates',
    scope: PermissionScope.both,
  },
  {
    slug: 'finance:fee-rules',
    name: 'Fee Rules',
    category: 'finance',
    description: 'VAT, percentage, fixed, tiered fee rules',
    scope: PermissionScope.both,
  },
  {
    slug: 'finance:providers',
    name: 'Payment Providers',
    category: 'finance',
    description: 'Chapa, Stripe, and provider configuration',
    scope: PermissionScope.both,
  },
  {
    slug: 'finance:webhooks',
    name: 'Payment Webhooks (ops)',
    category: 'finance',
    description: 'Webhook retry and ops endpoints',
    scope: PermissionScope.api,
  },
  {
    slug: 'wallet:own',
    name: 'My Wallet',
    category: 'finance',
    description: 'Current user wallet, top-up, payouts, receipts',
    scope: PermissionScope.both,
  },
  {
    slug: 'wallet:users',
    name: 'User Wallets (admin)',
    category: 'finance',
    description: 'Admin manage user wallets',
    scope: PermissionScope.both,
  },
  {
    slug: 'wallet:platform',
    name: 'Platform Wallet',
    category: 'finance',
    description: 'Platform wallet and analytics',
    scope: PermissionScope.both,
  },
  {
    slug: 'invoice:own',
    name: 'My Invoices',
    category: 'finance',
    description: 'Current user invoices',
    scope: PermissionScope.both,
  },
  {
    slug: 'invoice:admin',
    name: 'Invoices (admin)',
    category: 'finance',
    description: 'Admin invoice access',
    scope: PermissionScope.both,
  },
  {
    slug: 'transaction:own',
    name: 'My Transactions',
    category: 'finance',
    description: 'Current user payment transactions',
    scope: PermissionScope.both,
  },
  {
    slug: 'transaction:admin',
    name: 'Transactions (admin)',
    category: 'finance',
    description: 'Admin payment transactions',
    scope: PermissionScope.both,
  },
  {
    slug: 'topup:own',
    name: 'My Top-ups',
    category: 'finance',
    description: 'Wallet top-up for current user',
    scope: PermissionScope.both,
  },
  {
    slug: 'topup:admin',
    name: 'Top-ups (admin)',
    category: 'finance',
    description: 'Admin top-up management',
    scope: PermissionScope.both,
  },
  {
    slug: 'payout:own',
    name: 'My Payouts',
    category: 'finance',
    description: 'Payout requests for current user',
    scope: PermissionScope.both,
  },
  {
    slug: 'payout:admin',
    name: 'Payouts (admin)',
    category: 'finance',
    description: 'Admin payout approval and processing',
    scope: PermissionScope.both,
  },
  {
    slug: 'payout-bank:own',
    name: 'My Payout Bank Accounts',
    category: 'finance',
    description: 'Bank accounts for payouts',
    scope: PermissionScope.both,
  },
  {
    slug: 'payout-bank:admin',
    name: 'Payout Bank Accounts (admin)',
    category: 'finance',
    description: 'Verify and manage payout bank accounts',
    scope: PermissionScope.both,
  },
  {
    slug: 'receipt:own',
    name: 'My Receipts',
    category: 'finance',
    description: 'Wallet transaction receipts',
    scope: PermissionScope.both,
  },
  {
    slug: 'receipt:admin',
    name: 'Receipts (admin)',
    category: 'finance',
    description: 'Admin receipt access',
    scope: PermissionScope.both,
  },
  {
    slug: 'wallet-sharing:own',
    name: 'Wallet Sharing',
    category: 'finance',
    description: 'Share wallet access with other users',
    scope: PermissionScope.both,
  },
  {
    slug: 'wallet-export:own',
    name: 'Export My Wallet',
    category: 'finance',
    description: 'Export wallet data',
    scope: PermissionScope.both,
  },
  {
    slug: 'wallet-export:admin',
    name: 'Export Wallets (admin)',
    category: 'finance',
    description: 'Admin wallet exports',
    scope: PermissionScope.both,
  },
];

// ─── Action definitions (exported for authority-bundle seed) ───────────────────
export const ACTIONS: Array<{
  slug: string;
  name: string;
  description: string;
}> = [
  { slug: 'create', name: 'Create', description: 'Create a new record' },
  { slug: 'read', name: 'Read', description: 'Read / view a record' },
  { slug: 'update', name: 'Update', description: 'Update an existing record' },
  { slug: 'delete', name: 'Delete', description: 'Delete a record' },
  { slug: 'list', name: 'List', description: 'List / query records' },
  { slug: 'export', name: 'Export', description: 'Export data' },
  { slug: 'import', name: 'Import', description: 'Import data' },
  { slug: 'approve', name: 'Approve', description: 'Approve a request' },
  { slug: 'reject', name: 'Reject', description: 'Reject a request' },
  { slug: 'assign', name: 'Assign', description: 'Assign to a user' },
  { slug: 'comment', name: 'Comment', description: 'Add a comment' },
  { slug: 'download', name: 'Download', description: 'Download a file' },
  { slug: 'upload', name: 'Upload', description: 'Upload a file' },
  { slug: 'share', name: 'Share', description: 'Share with others' },
  { slug: 'archive', name: 'Archive', description: 'Archive a record' },
];

// ─── Custom role definitions ───────────────────────────────────────────────────
// slug must start with "custom:" per schema convention
// scopeType on CustomRole is an extension point for future workspace/project assignment tables
const CUSTOM_ROLES: Array<{
  name: string;
  slug: string;
  description: string;
  isSystem: boolean;
  scopeType?: CustomRoleScope;
  permissions: Array<{ resource: string; actions: string[] }>;
}> = [
  {
    name: 'Super Administrator',
    slug: 'custom:super-admin',
    description: 'Full unrestricted access to all resources.',
    isSystem: true,
    permissions: RESOURCES.map((r) => ({
      resource: r.slug,
      actions: ACTIONS.map((a) => a.slug),
    })),
  },
  {
    name: 'Administrator',
    slug: 'custom:admin',
    description: 'User, role, and system management.',
    isSystem: true,
    permissions: [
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
      { resource: 'notification:inbox', actions: ['read', 'list', 'create'] },
      { resource: 'page:admin', actions: ['read'] },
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
    ],
  },
  {
    name: 'Manager',
    slug: 'custom:manager',
    description: 'Creates approvals and manages documents.',
    isSystem: true,
    permissions: [
      {
        resource: 'document:files',
        actions: ['create', 'read', 'update', 'list', 'upload', 'download'],
      },
      {
        resource: 'document:folders',
        actions: ['create', 'read', 'update', 'list'],
      },
      { resource: 'approval:requests', actions: ['create', 'read', 'list'] },
      { resource: 'system:announcements', actions: ['read', 'list'] },
      { resource: 'notification:inbox', actions: ['read', 'list'] },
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
      { resource: 'learning:courses', actions: ['read', 'list'] },
      { resource: 'learning:content', actions: ['read', 'list'] },
      { resource: 'learning:exams', actions: ['read', 'list'] },
      { resource: 'learning:resources', actions: ['read', 'list'] },
      { resource: 'learning:checklists', actions: ['read', 'list'] },
      { resource: 'learning:practical-assessments', actions: ['read', 'list'] },
      { resource: 'learning:certificates', actions: ['read', 'list'] },
    ],
  },
  {
    name: 'Member',
    slug: 'custom:team-member',
    description: 'Standard contributor.',
    isSystem: true,
    permissions: [
      { resource: 'document:files', actions: ['read', 'list', 'download'] },
      { resource: 'document:folders', actions: ['read', 'list'] },
      { resource: 'approval:requests', actions: ['read', 'list'] },
      { resource: 'system:announcements', actions: ['read', 'list'] },
      { resource: 'notification:inbox', actions: ['read', 'list'] },
      { resource: 'wallet:own', actions: ['read', 'list', 'create', 'update'] },
      { resource: 'invoice:own', actions: ['read', 'list', 'create'] },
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
    name: 'Viewer',
    slug: 'custom:viewer',
    description: 'Read-only access.',
    isSystem: true,
    permissions: [
      { resource: 'document:files', actions: ['read', 'list'] },
      { resource: 'system:announcements', actions: ['read', 'list'] },
      { resource: 'notification:inbox', actions: ['read', 'list'] },
      { resource: 'learning:courses', actions: ['read', 'list'] },
      { resource: 'learning:content', actions: ['read', 'list'] },
      { resource: 'learning:exams', actions: ['read', 'list'] },
      { resource: 'learning:resources', actions: ['read', 'list'] },
      { resource: 'learning:checklists', actions: ['read', 'list'] },
      { resource: 'learning:practical-assessments', actions: ['read', 'list'] },
      { resource: 'learning:certificates', actions: ['read', 'list'] },
    ],
  },
];

export async function seedPermissions(prisma: PrismaClient): Promise<void> {
  const resourceMap = new Map<string, string>();
  for (const r of RESOURCES) {
    const record = await prisma.permissionResource.upsert({
      where: { slug: r.slug },
      update: { scope: r.scope },
      create: {
        slug: r.slug,
        name: r.name,
        category: r.category,
        description: r.description,
        scope: r.scope,
      },
    });
    resourceMap.set(record.slug, record.id);
  }
  console.log(`  ✔ ${RESOURCES.length} permission resources upserted.`);

  const actionMap = new Map<string, string>();
  for (const a of ACTIONS) {
    const record = await prisma.permissionAction.upsert({
      where: { slug: a.slug },
      update: {},
      create: { slug: a.slug, name: a.name, description: a.description },
    });
    actionMap.set(record.slug, record.id);
  }
  console.log(`  ✔ ${ACTIONS.length} permission actions upserted.`);

  for (const roleDef of CUSTOM_ROLES) {
    const role = await prisma.customRole.upsert({
      where: { slug: roleDef.slug },
      update: {
        name: roleDef.name,
        description: roleDef.description,
        scopeType: roleDef.scopeType ?? undefined,
      },
      create: {
        name: roleDef.name,
        slug: roleDef.slug,
        description: roleDef.description,
        isSystem: roleDef.isSystem,
        scopeType: roleDef.scopeType ?? undefined,
      },
    });

    let permCount = 0;
    for (const perm of roleDef.permissions) {
      const resourceId = resourceMap.get(perm.resource);
      if (!resourceId) continue;

      for (const actionSlug of perm.actions) {
        const actionId = actionMap.get(actionSlug);
        if (!actionId) continue;

        await prisma.rolePermission.upsert({
          where: {
            customRoleId_permissionResourceId_permissionActionId: {
              customRoleId: role.id,
              permissionResourceId: resourceId,
              permissionActionId: actionId,
            },
          },
          update: {},
          create: {
            customRoleId: role.id,
            permissionResourceId: resourceId,
            permissionActionId: actionId,
          },
        });
        permCount++;
      }
    }
    console.log(
      `  ✔ Role "${roleDef.name}" — ${permCount} permissions upserted.`,
    );
  }
}
