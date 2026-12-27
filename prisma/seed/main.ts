import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/client';

import { seedSystemSettings } from './system-settings.seed';
import { seedSuperAdmin } from './super-admin.seed';
import { seedPermissions } from './permissions.seed';
import {
  seedAuthorityBundles,
  mapUsersToAuthorityBundles,
} from './authority-bundle.seed';
import { seedDemoUsers } from './demo-users.seed';
import { seedFinancial } from './financial.seed';
import { seedDsimsCatalog } from './dsims-catalog.seed';
import { seedLmsCatalog } from './lms-catalog.seed';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL ?? '',
});
const prisma = new PrismaClient({ adapter });

async function main(): Promise<void> {
  console.log('\n🌱  Starting database seed...\n');

  console.log('📋  System Settings');
  await seedSystemSettings(prisma);

  console.log('\n👑  Super Admin');
  await seedSuperAdmin(prisma);

  console.log('\n🔐  Permissions & Roles');
  await seedPermissions(prisma);

  console.log('\n📦  Authority Bundles');
  const bundleIdByName = await seedAuthorityBundles(prisma);
  await mapUsersToAuthorityBundles(prisma, bundleIdByName);

  console.log('\n💳  Financial');
  await seedFinancial(prisma);

  console.log('\n🏫  DSIMS Catalog (branch, packages)');
  await seedDsimsCatalog(prisma);

  if (process.env.NODE_ENV !== 'production') {
    console.log('\n👥  Demo Users (non-production only)');
    await seedDemoUsers(prisma);
  } else {
    console.log('\n⏭️   Skipping demo users (NODE_ENV=production).');
  }

  console.log('\n📚  LMS Catalog (intro cards, theory, mock exams)');
  await seedLmsCatalog(prisma);

  console.log('\n✅  Seed complete.\n');
}

main()
  .catch((err) => {
    console.error('\n❌  Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
