import { PrismaClient, Role } from '../generated/client';

export async function seedSystemSettings(prisma: PrismaClient): Promise<void> {
  const count = await prisma.systemSettings.count();
  if (count > 0) {
    console.log('  ↳ SystemSettings already seeded, skipping.');
    return;
  }

  await prisma.systemSettings.create({
    data: {
      appName: 'TOP-DS-IMS',
      maintenanceMode: false,
      allowRegistration: true,
      defaultUserRole: Role.USER,
      maxWorkspacesPerUser: 5,
    },
  });

  console.log('  ✔ SystemSettings created.');
}
