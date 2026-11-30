import { LicenseClass, PackageType, PrismaClient } from '../generated/client';

/** Seed default branch, yard, and sample training packages for local/dev. */
export async function seedDsimsCatalog(prisma: PrismaClient): Promise<void> {
  const branch = await prisma.branch.upsert({
    where: { code: 'HQ' },
    update: {
      name: 'TOP DSIMS Headquarters',
      isActive: true,
    },
    create: {
      referenceId: 'SYN-BRN-00001',
      name: 'TOP DSIMS Headquarters',
      code: 'HQ',
      address: 'Addis Ababa',
      isActive: true,
    },
  });
  console.log(`  ✔ Branch "${branch.code}" (${branch.id})`);

  const yard = await prisma.yard.upsert({
    where: { referenceId: 'SYN-YRD-00001' },
    update: { name: 'Main Yard', isActive: true },
    create: {
      referenceId: 'SYN-YRD-00001',
      branchId: branch.id,
      name: 'Main Yard',
      capacity: 20,
      isActive: true,
    },
  });
  console.log(`  ✔ Yard "${yard.name}"`);

  const packages: Array<{
    referenceId: string;
    name: string;
    licenseClass: LicenseClass;
    theoryLessonCount: number;
    practicalLessonCount: number;
    basePrice: string;
  }> = [
    {
      referenceId: 'SYN-PKG-00001',
      name: 'Class B Full Package',
      licenseClass: LicenseClass.B,
      theoryLessonCount: 10,
      practicalLessonCount: 20,
      basePrice: '15000.0000',
    },
    {
      referenceId: 'SYN-PKG-00002',
      name: 'Class A Full Package',
      licenseClass: LicenseClass.A,
      theoryLessonCount: 8,
      practicalLessonCount: 15,
      basePrice: '12000.0000',
    },
    {
      referenceId: 'SYN-PKG-00003',
      name: 'Class C Full Package',
      licenseClass: LicenseClass.C,
      theoryLessonCount: 12,
      practicalLessonCount: 25,
      basePrice: '20000.0000',
    },
  ];

  for (const pkg of packages) {
    await prisma.trainingPackage.upsert({
      where: { referenceId: pkg.referenceId },
      update: {
        name: pkg.name,
        isActive: true,
        basePrice: pkg.basePrice,
        branchId: branch.id,
      },
      create: {
        referenceId: pkg.referenceId,
        branchId: branch.id,
        name: pkg.name,
        licenseClass: pkg.licenseClass,
        packageType: PackageType.FULL,
        theoryLessonCount: pkg.theoryLessonCount,
        practicalLessonCount: pkg.practicalLessonCount,
        basePrice: pkg.basePrice,
        currencyCode: 'ETB',
        isActive: true,
      },
    });
    console.log(`  ✔ Package "${pkg.name}"`);
  }
}
