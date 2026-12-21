import {
  ContentPublishStatus,
  EnrollmentStatus,
  LearningMaterialKind,
  LicenseCategory,
  LicenseClass,
  PrismaClient,
  QuestionDifficulty,
} from '../generated/client';

/** Seed theory-teacher-owned intro cards, theory courses, and mock exams. */
export async function seedLmsCatalog(prisma: PrismaClient): Promise<void> {
  const theoryTeacher =
    (await prisma.user.findFirst({
      where: { email: 'theory@top-ds-ims.local' },
      select: { id: true },
    })) ??
    (await prisma.user.findFirst({
      where: { role: { in: ['SUPER_ADMIN', 'ADMIN'] } },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    }));

  const createdById = theoryTeacher?.id ?? null;

  const introDefs = [
    {
      referenceId: 'SYN-RES-00001',
      title: 'Auto — Welcome while waiting for class',
      topic: 'Waiting class',
      licenseCategory: LicenseCategory.AUTO,
      licenseClass: LicenseClass.B,
      materialKind: LearningMaterialKind.INTRO_CARD,
      fileUrl: 'https://cdn.example.com/lms/auto-waiting-intro.pdf',
    },
    {
      referenceId: 'SYN-RES-00002',
      title: 'Auto — Pre-theory tip: road signs',
      topic: 'Road Signs',
      licenseCategory: LicenseCategory.AUTO,
      licenseClass: LicenseClass.B,
      materialKind: LearningMaterialKind.THEORY_TIP,
      fileUrl: 'https://cdn.example.com/lms/auto-signs-tip.pdf',
    },
    {
      referenceId: 'SYN-RES-00003',
      title: 'Hezeb Ande — Welcome while waiting for class',
      topic: 'Waiting class',
      licenseCategory: LicenseCategory.HEZEB_ANDE,
      licenseClass: LicenseClass.C,
      materialKind: LearningMaterialKind.INTRO_CARD,
      fileUrl: 'https://cdn.example.com/lms/hezeb-waiting-intro.pdf',
    },
    {
      referenceId: 'SYN-RES-00004',
      title: 'Hezeb Ande — Pre-theory tip: vehicle checks',
      topic: 'Vehicle Checks',
      licenseCategory: LicenseCategory.HEZEB_ANDE,
      licenseClass: LicenseClass.C,
      materialKind: LearningMaterialKind.THEORY_TIP,
      fileUrl: 'https://cdn.example.com/lms/hezeb-checks-tip.pdf',
    },
  ] as const;

  for (const def of introDefs) {
    await prisma.resourceLibraryItem.upsert({
      where: { referenceId: def.referenceId },
      update: {
        title: def.title,
        topic: def.topic,
        licenseCategory: def.licenseCategory,
        licenseClass: def.licenseClass,
        materialKind: def.materialKind,
        fileUrl: def.fileUrl,
        offlineFileUrl: def.fileUrl,
        downloadable: true,
        availableFromStatus: EnrollmentStatus.REGISTERED,
        status: ContentPublishStatus.PUBLISHED,
        createdById,
      },
      create: {
        referenceId: def.referenceId,
        title: def.title,
        topic: def.topic,
        licenseCategory: def.licenseCategory,
        licenseClass: def.licenseClass,
        language: 'en',
        materialKind: def.materialKind,
        fileUrl: def.fileUrl,
        offlineFileUrl: def.fileUrl,
        downloadable: true,
        availableFromStatus: EnrollmentStatus.REGISTERED,
        audienceStatuses: [],
        status: ContentPublishStatus.PUBLISHED,
        createdById,
      },
    });
  }
  console.log(`  ✔ ${introDefs.length} intro/tip resources`);

  for (const category of [
    {
      courseRef: 'SYN-CRS-00001',
      moduleRef: 'SYN-MOD-00001',
      lessonRef: 'SYN-LSN-00001',
      examRef: 'SYN-EXM-00001',
      questionRef: 'SYN-QST-00001',
      licenseCategory: LicenseCategory.AUTO,
      licenseClass: LicenseClass.B,
      title: 'Auto Official Theory',
      examTitle: 'Auto Mock Exam',
      topic: 'Road Signs',
    },
    {
      courseRef: 'SYN-CRS-00002',
      moduleRef: 'SYN-MOD-00002',
      lessonRef: 'SYN-LSN-00002',
      examRef: 'SYN-EXM-00002',
      questionRef: 'SYN-QST-00002',
      licenseCategory: LicenseCategory.HEZEB_ANDE,
      licenseClass: LicenseClass.C,
      title: 'Hezeb Ande Official Theory',
      examTitle: 'Hezeb Ande Mock Exam',
      topic: 'Heavy Vehicle Safety',
    },
  ] as const) {
    const course = await prisma.course.upsert({
      where: { referenceId: category.courseRef },
      update: {
        title: category.title,
        licenseCategory: category.licenseCategory,
        licenseClass: category.licenseClass,
        materialKind: LearningMaterialKind.OFFICIAL_THEORY,
        status: ContentPublishStatus.PUBLISHED,
        createdById,
      },
      create: {
        referenceId: category.courseRef,
        title: category.title,
        licenseCategory: category.licenseCategory,
        licenseClass: category.licenseClass,
        materialKind: LearningMaterialKind.OFFICIAL_THEORY,
        language: 'en',
        description: `${category.title} starter course`,
        version: 1,
        status: ContentPublishStatus.PUBLISHED,
        createdById,
      },
    });

    const module = await prisma.module.upsert({
      where: { referenceId: category.moduleRef },
      update: {
        title: 'Core Theory',
        status: ContentPublishStatus.PUBLISHED,
        courseId: course.id,
      },
      create: {
        referenceId: category.moduleRef,
        courseId: course.id,
        title: 'Core Theory',
        sortOrder: 0,
        status: ContentPublishStatus.PUBLISHED,
      },
    });

    await prisma.lesson.upsert({
      where: { referenceId: category.lessonRef },
      update: {
        title: 'Lesson 1',
        body: 'Starter theory lesson content.',
        downloadable: true,
        offlineFileUrl: `https://cdn.example.com/lms/${category.licenseCategory.toLowerCase()}-lesson1.pdf`,
        status: ContentPublishStatus.PUBLISHED,
        moduleId: module.id,
        createdById,
      },
      create: {
        referenceId: category.lessonRef,
        moduleId: module.id,
        title: 'Lesson 1',
        contentType: 'text',
        body: 'Starter theory lesson content.',
        language: 'en',
        sortOrder: 0,
        downloadable: true,
        offlineFileUrl: `https://cdn.example.com/lms/${category.licenseCategory.toLowerCase()}-lesson1.pdf`,
        status: ContentPublishStatus.PUBLISHED,
        createdById,
      },
    });

    const question = await prisma.question.upsert({
      where: { referenceId: category.questionRef },
      update: {
        topic: category.topic,
        licenseClass: category.licenseClass,
        licenseCategory: category.licenseCategory,
        courseId: course.id,
        isActive: true,
        createdById,
      },
      create: {
        referenceId: category.questionRef,
        courseId: course.id,
        topic: category.topic,
        difficulty: QuestionDifficulty.EASY,
        licenseClass: category.licenseClass,
        licenseCategory: category.licenseCategory,
        language: 'en',
        prompt: `Sample ${category.licenseCategory} theory question?`,
        explanation: 'Correct because it matches the traffic rule.',
        isActive: true,
        createdById,
        options: {
          create: [
            {
              optionKey: 'A',
              text: 'Correct answer',
              isCorrect: true,
              sortOrder: 0,
            },
            {
              optionKey: 'B',
              text: 'Incorrect answer',
              isCorrect: false,
              sortOrder: 1,
            },
          ],
        },
      },
    });

    // Ensure options exist when question already existed without nested create.
    const optionCount = await prisma.questionOption.count({
      where: { questionId: question.id },
    });
    if (optionCount === 0) {
      await prisma.questionOption.createMany({
        data: [
          {
            questionId: question.id,
            optionKey: 'A',
            text: 'Correct answer',
            isCorrect: true,
            sortOrder: 0,
          },
          {
            questionId: question.id,
            optionKey: 'B',
            text: 'Incorrect answer',
            isCorrect: false,
            sortOrder: 1,
          },
        ],
      });
    }

    await prisma.exam.upsert({
      where: { referenceId: category.examRef },
      update: {
        title: category.examTitle,
        courseId: course.id,
        licenseCategory: category.licenseCategory,
        licenseClass: category.licenseClass,
        passThreshold: 70,
        questionCount: 1,
        status: ContentPublishStatus.PUBLISHED,
        createdById,
      },
      create: {
        referenceId: category.examRef,
        courseId: course.id,
        title: category.examTitle,
        licenseCategory: category.licenseCategory,
        licenseClass: category.licenseClass,
        language: 'en',
        passThreshold: 70,
        durationMin: 20,
        questionCount: 1,
        status: ContentPublishStatus.PUBLISHED,
        createdById,
      },
    });

    console.log(
      `  ✔ ${category.licenseCategory} theory course + mock exam (${category.courseRef})`,
    );
  }
}
