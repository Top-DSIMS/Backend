import type { PrismaClient } from '../../prisma/generated/client';

const APP_PREFIX = 'SYN';

/**
 * Human-readable **reference IDs** (not UUIDs): stable labels for support, audits,
 * and UI (e.g. “SYN-DOC-00412”). Format: `SYN-{PREFIX}-{5-digit sequence}`.
 *
 * Sequences are stored in the `reference_id_sequence` table (see migrations). The
 * counter can drift behind reality if rows were inserted without bumping the counter
 * (imports, manual SQL, failed transactions). We therefore **re-check uniqueness**
 * against the target Prisma model before returning an ID, and advance the sequence
 * until we find a free number.
 */

/** Matches prisma/schema/migrations/*_reference_id_sequence/migration.sql */
const CREATE_SEQUENCE_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS "reference_id_sequence" (
  "prefix" TEXT NOT NULL,
  "last_number" BIGINT NOT NULL DEFAULT 0,
  CONSTRAINT "reference_id_sequence_pkey" PRIMARY KEY ("prefix")
);
`;

let ensureSequenceTablePromise: Promise<void> | null = null;

function ensureReferenceIdSequenceTable(prisma: PrismaClient): Promise<void> {
  if (!ensureSequenceTablePromise) {
    ensureSequenceTablePromise = prisma
      .$executeRawUnsafe(CREATE_SEQUENCE_TABLE_SQL)
      .then(() => undefined);
  }
  return ensureSequenceTablePromise;
}

/**
 * Gets the next sequence number for the given prefix using the
 * reference_id_sequence table. Atomic under concurrency (INSERT ... ON CONFLICT
 * DO UPDATE ... RETURNING).
 */
async function getNextNumberFromSequence(
  prisma: PrismaClient,
  prefix: string,
): Promise<number> {
  await ensureReferenceIdSequenceTable(prisma);
  const result = await prisma.$queryRaw<Array<{ last_number: bigint }>>`
    INSERT INTO reference_id_sequence (prefix, last_number)
    VALUES (${prefix}, 1)
    ON CONFLICT (prefix)
    DO UPDATE SET last_number = reference_id_sequence.last_number + 1
    RETURNING last_number
  `;
  const row = result[0];
  if (!row) return 1;
  const num = Number(row.last_number);
  return Number.isFinite(num) ? num : 1;
}

type CountDelegate = {
  count: (args: { where: { referenceId: string } }) => Promise<number>;
};

async function referenceIdExistsInTable(
  prisma: PrismaClient,
  table: keyof PrismaClient,
  referenceId: string,
): Promise<boolean> {
  const delegate = prisma[table] as unknown as CountDelegate | undefined;
  if (!delegate?.count) return false;
  try {
    const n = await delegate.count({ where: { referenceId } });
    return n > 0;
  } catch {
    return false;
  }
}

const MAX_ALLOCATION_ATTEMPTS = 64;

/**
 * Generates a sequential, human-readable reference ID that is **not** already
 * present on the given Prisma model (`table` must expose `referenceId` + `count`).
 *
 * Format: SYN-{PREFIX}-00001
 * Example: SYN-USR-00001, SYN-DOC-00042
 */
export async function generateReferenceId(
  prisma: PrismaClient,
  table: keyof PrismaClient,
  prefix: string,
): Promise<string> {
  for (let attempt = 0; attempt < MAX_ALLOCATION_ATTEMPTS; attempt++) {
    const num = await getNextNumberFromSequence(prisma, prefix);
    const referenceId = `${APP_PREFIX}-${prefix}-${String(num).padStart(5, '0')}`;
    const exists = await referenceIdExistsInTable(prisma, table, referenceId);
    if (!exists) return referenceId;
  }
  throw new Error(
    `Could not allocate a unique reference id for table "${String(table)}" prefix "${prefix}"`,
  );
}

/** True when Prisma reports unique violation on `referenceId` (concurrent insert edge case). */
export function isPrismaUniqueReferenceIdError(e: unknown): boolean {
  if (e === null || typeof e !== 'object') return false;
  const any = e as { code?: string; meta?: { target?: unknown } };
  if (any.code !== 'P2002') return false;
  const t = any.meta?.target;
  if (Array.isArray(t)) return t.includes('referenceId');
  if (typeof t === 'string') return t.includes('referenceId');
  return true;
}
