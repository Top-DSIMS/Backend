import {
  LicenseCategory,
  LicenseClass,
  PackageType,
  PrismaClient,
  PromoDiscountType,
} from '../generated/client';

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
    licenseCategory: LicenseCategory;
    theoryLessonCount: number;
    practicalLessonCount: number;
    basePrice: string;
  }> = [
    {
      referenceId: 'SYN-PKG-00001',
      name: 'Auto Full Package',
      licenseClass: LicenseClass.B,
      licenseCategory: LicenseCategory.AUTO,
      theoryLessonCount: 10,
      practicalLessonCount: 20,
      basePrice: '15000.0000',
    },
    {
      referenceId: 'SYN-PKG-00002',
      name: 'Hezeb Ande Full Package',
      licenseClass: LicenseClass.C,
      licenseCategory: LicenseCategory.HEZEB_ANDE,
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
        licenseClass: pkg.licenseClass,
        licenseCategory: pkg.licenseCategory,
      },
      create: {
        referenceId: pkg.referenceId,
        branchId: branch.id,
        name: pkg.name,
        licenseClass: pkg.licenseClass,
        licenseCategory: pkg.licenseCategory,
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

  await prisma.trainingPackage.updateMany({
    where: { referenceId: 'SYN-PKG-00003' },
    data: { isActive: false },
  });

  await prisma.promoCode.upsert({
    where: { code: 'TOPAUTO10' },
    update: {
      isActive: true,
      discountValue: '10.0000',
      eligibleCategories: [LicenseCategory.AUTO],
    },
    create: {
      referenceId: 'SYN-PRM-00001',
      code: 'TOPAUTO10',
      discountType: PromoDiscountType.PERCENT,
      discountValue: '10.0000',
      maxUses: 1000,
      eligibleCategories: [LicenseCategory.AUTO],
      isActive: true,
    },
  });
  console.log('  ✔ Promo "TOPAUTO10"');
}
