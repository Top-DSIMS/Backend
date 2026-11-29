export type FeatureSpec = {
  id: string;
  name: string;
  description: string;
  category: 'domain' | 'integration' | 'infra' | 'devtool';
  paths?: string[];
  appModuleImports?: string[];
  swaggerTags?: string[];
  envKeys?: string[];
};

export const templateCleanupManifest: FeatureSpec[] = [
  {
    id: 'announcement',
    name: 'Announcement module',
    description: 'Removes announcement APIs and schema.',
    category: 'domain',
    paths: ['src/modules/announcement', 'prisma/schema/announcement.prisma'],
    appModuleImports: ['AnnouncementModule'],
    swaggerTags: ['Announcements'],
  },
  {
    id: 'approval',
    name: 'Approval module',
    description: 'Removes approval workflow APIs and schema.',
    category: 'domain',
    paths: ['src/modules/approval', 'prisma/schema/approval.prisma'],
    appModuleImports: ['ApprovalModule'],
    swaggerTags: ['Approvals', 'Approval Workflows'],
  },
  {
    id: 'document',
    name: 'Document module',
    description: 'Removes document APIs and schema.',
    category: 'domain',
    paths: ['src/modules/document', 'prisma/schema/document.prisma'],
    appModuleImports: ['DocumentModule'],
    swaggerTags: ['Documents'],
  },
  {
    id: 'financial',
    name: 'Financial module',
    description: 'Removes financial APIs and financial schema files.',
    category: 'domain',
    paths: [
      'src/modules/financial',
      'prisma/schema/financial-enums.prisma',
      'prisma/schema/financial-invoice.prisma',
      'prisma/schema/financial-payment.prisma',
      'prisma/schema/financial-wallet.prisma',
      'prisma/schema/financial-webhook.prisma',
      'docs/FINANCIAL.md',
    ],
    appModuleImports: ['FinancialModule'],
  },
  {
    id: 'sentry',
    name: 'Sentry integration',
    description: 'Removes Sentry env keys from .env.example.',
    category: 'integration',
    envKeys: ['SENTRY_DSN', 'SENTRY_ENVIRONMENT', 'SENTRY_TRACES_SAMPLE_RATE'],
  },
];
