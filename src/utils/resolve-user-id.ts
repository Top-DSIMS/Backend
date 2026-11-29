import { BadRequestException } from '@nestjs/common';
import type { PrismaClient } from '../../prisma/generated/client';

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Resolves a user identifier (UUID, referenceId e.g. SYN-USR-00001, or Better Auth user id) to the canonical User.id.
 * @throws BadRequestException if no user is found
 */
export async function resolveUserId(
  prisma: PrismaClient,
  userIdOrRef: string,
): Promise<string> {
  if (UUID_V4.test(userIdOrRef)) return userIdOrRef;
  const user = await prisma.user.findFirst({
    where: {
      OR: [{ id: userIdOrRef }, { referenceId: userIdOrRef }],
    },
    select: { id: true },
  });
  if (!user) {
    throw new BadRequestException(
      `User not found for id or referenceId: ${userIdOrRef}`,
    );
  }
  return user.id;
}
