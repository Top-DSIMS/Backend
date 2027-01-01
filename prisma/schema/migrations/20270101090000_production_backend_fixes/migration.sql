-- Transport authority email delivery is recorded, not assumed.
CREATE TYPE "TransportAuthorityEmailStatus" AS ENUM ('NOT_SENT', 'SENT', 'FAILED');

ALTER TABLE "transport_authority_submissions"
  ADD COLUMN "emailStatus" "TransportAuthorityEmailStatus" NOT NULL DEFAULT 'NOT_SENT',
  ADD COLUMN "emailedAt" TIMESTAMP(3),
  ADD COLUMN "emailLastAttemptAt" TIMESTAMP(3),
  ADD COLUMN "emailError" VARCHAR(255);

-- One rating per trainee and session. The composite index also serves lookups by
-- trainee, so it replaces the single-column one.
DROP INDEX "feedback_ratings_traineeProfileId_idx";
CREATE UNIQUE INDEX "feedback_ratings_traineeProfileId_sessionId_key"
  ON "feedback_ratings" ("traineeProfileId", "sessionId");

-- Permission catalogue entries (the seed upserts the same rows).
INSERT INTO "PermissionResource" ("id", "slug", "name", "description", "category", "scope", "updatedAt")
VALUES
  (gen_random_uuid()::text, 'enrollment:students', 'Student Records', 'Staff view and correction of student personal details', 'enrollment', 'both', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'organization:branches', 'Branches & Yards', 'Branch and training yard directory', 'organization', 'both', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'training:ratings', 'Practical Training — Ratings', 'Trainee ratings of trainers (read by Management only)', 'training', 'both', CURRENT_TIMESTAMP)
ON CONFLICT ("slug") DO NOTHING;

-- Grants for the system bundles. Matches nothing on an empty database, where
-- the seed creates the bundles with the same grants.
INSERT INTO "AuthorityPermission" ("id", "authorityBundleId", "resourceSlug", "actionSlug")
SELECT gen_random_uuid()::text, b."id", g."resource", g."action"
FROM "AuthorityBundle" b
JOIN (VALUES
  ('REGISTRAR', 'notification:inbox', 'update'),
  ('PLATFORM_ADMIN', 'notification:inbox', 'update'),
  ('REGISTRAR', 'enrollment:students', 'read'),
  ('REGISTRAR', 'enrollment:students', 'list'),
  ('REGISTRAR', 'enrollment:students', 'update'),
  ('MANAGEMENT', 'enrollment:students', 'read'),
  ('MANAGEMENT', 'enrollment:students', 'list'),
  ('MANAGEMENT', 'enrollment:students', 'update'),
  ('PLATFORM_ADMIN', 'enrollment:students', 'read'),
  ('PLATFORM_ADMIN', 'enrollment:students', 'list'),
  ('PLATFORM_ADMIN', 'enrollment:students', 'update'),
  ('REGISTRAR', 'organization:branches', 'read'),
  ('REGISTRAR', 'organization:branches', 'list'),
  ('MANAGEMENT', 'organization:branches', 'read'),
  ('MANAGEMENT', 'organization:branches', 'list'),
  ('PLATFORM_ADMIN', 'organization:branches', 'read'),
  ('PLATFORM_ADMIN', 'organization:branches', 'list'),
  ('MANAGEMENT', 'training:ratings', 'read'),
  ('MANAGEMENT', 'training:ratings', 'list'),
  ('PLATFORM_ADMIN', 'training:ratings', 'read'),
  ('PLATFORM_ADMIN', 'training:ratings', 'list'),
  ('TRAINEE', 'training:ratings', 'create')
) AS g("bundle", "resource", "action") ON g."bundle" = b."name"
ON CONFLICT ("authorityBundleId", "resourceSlug", "actionSlug") DO NOTHING;
