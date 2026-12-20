-- AlterTable: link questions to optional course/module/lesson and make legacy choicesJson nullable
ALTER TABLE "question_bank"
    ADD COLUMN "courseId" TEXT,
    ADD COLUMN "moduleId" TEXT,
    ADD COLUMN "lessonId" TEXT,
    ALTER COLUMN "choicesJson" DROP NOT NULL;

-- AlterTable: persist mock exam result summary fields on exam_attempts
ALTER TABLE "exam_attempts"
    ADD COLUMN "totalQuestions" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "correctCount" INTEGER,
    ADD COLUMN "incorrectCount" INTEGER,
    ADD COLUMN "unansweredCount" INTEGER,
    ADD COLUMN "passThreshold" INTEGER,
    ADD COLUMN "passed" BOOLEAN,
    ADD COLUMN "scoredAt" TIMESTAMP(3);

-- CreateTable: normalized question options with answer key
CREATE TABLE "question_options" (
    "id" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "optionKey" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "isCorrect" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "question_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable: exact question set and shuffled option order per attempt
CREATE TABLE "exam_attempt_questions" (
    "id" TEXT NOT NULL,
    "attemptId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "shuffledOptionIds" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_attempt_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable: persisted submitted answers and backend-calculated correctness
CREATE TABLE "exam_attempt_answers" (
    "id" TEXT NOT NULL,
    "attemptId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "selectedOptionId" TEXT,
    "isCorrect" BOOLEAN NOT NULL DEFAULT false,
    "answeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_attempt_answers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "question_bank_courseId_isActive_idx" ON "question_bank"("courseId", "isActive");

-- CreateIndex
CREATE INDEX "question_bank_moduleId_isActive_idx" ON "question_bank"("moduleId", "isActive");

-- CreateIndex
CREATE INDEX "question_bank_lessonId_isActive_idx" ON "question_bank"("lessonId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "question_options_questionId_optionKey_key" ON "question_options"("questionId", "optionKey");

-- CreateIndex
CREATE INDEX "question_options_questionId_sortOrder_idx" ON "question_options"("questionId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "exam_attempt_questions_attemptId_questionId_key" ON "exam_attempt_questions"("attemptId", "questionId");

-- CreateIndex
CREATE INDEX "exam_attempt_questions_attemptId_sortOrder_idx" ON "exam_attempt_questions"("attemptId", "sortOrder");

-- CreateIndex
CREATE INDEX "exam_attempt_questions_questionId_idx" ON "exam_attempt_questions"("questionId");

-- CreateIndex
CREATE UNIQUE INDEX "exam_attempt_answers_attemptId_questionId_key" ON "exam_attempt_answers"("attemptId", "questionId");

-- CreateIndex
CREATE INDEX "exam_attempt_answers_attemptId_idx" ON "exam_attempt_answers"("attemptId");

-- CreateIndex
CREATE INDEX "exam_attempt_answers_questionId_idx" ON "exam_attempt_answers"("questionId");

-- CreateIndex
CREATE INDEX "exam_attempt_answers_selectedOptionId_idx" ON "exam_attempt_answers"("selectedOptionId");

-- CreateIndex: enforce at most one active IN_PROGRESS attempt per trainee and exam
CREATE UNIQUE INDEX "exam_attempts_one_active_per_trainee_exam_idx"
    ON "exam_attempts"("traineeProfileId", "examId")
    WHERE "status" = 'IN_PROGRESS';

-- AddForeignKey
ALTER TABLE "question_bank"
    ADD CONSTRAINT "question_bank_courseId_fkey"
    FOREIGN KEY ("courseId") REFERENCES "courses"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_bank"
    ADD CONSTRAINT "question_bank_moduleId_fkey"
    FOREIGN KEY ("moduleId") REFERENCES "modules"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_bank"
    ADD CONSTRAINT "question_bank_lessonId_fkey"
    FOREIGN KEY ("lessonId") REFERENCES "lessons"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_options"
    ADD CONSTRAINT "question_options_questionId_fkey"
    FOREIGN KEY ("questionId") REFERENCES "question_bank"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_attempt_questions"
    ADD CONSTRAINT "exam_attempt_questions_attemptId_fkey"
    FOREIGN KEY ("attemptId") REFERENCES "exam_attempts"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_attempt_questions"
    ADD CONSTRAINT "exam_attempt_questions_questionId_fkey"
    FOREIGN KEY ("questionId") REFERENCES "question_bank"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_attempt_answers"
    ADD CONSTRAINT "exam_attempt_answers_attemptId_fkey"
    FOREIGN KEY ("attemptId") REFERENCES "exam_attempts"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_attempt_answers"
    ADD CONSTRAINT "exam_attempt_answers_questionId_fkey"
    FOREIGN KEY ("questionId") REFERENCES "question_bank"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_attempt_answers"
    ADD CONSTRAINT "exam_attempt_answers_selectedOptionId_fkey"
    FOREIGN KEY ("selectedOptionId") REFERENCES "question_options"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
