import { applyDecorators } from '@nestjs/common';
import { Matches } from 'class-validator';

/**
 * Shape of a canonical `User.id`.
 *
 * Accounts created through Better Auth get a 32-character alphanumeric id
 * (`FYlpm4hwUeefywxwm30I7OHa3b6TOVwI`), while seeded/legacy rows use UUIDs.
 * Both are the same identity: the primary key of `users`.
 */
export const USER_ID_REGEX = /^[A-Za-z0-9][A-Za-z0-9_-]{7,63}$/;

/**
 * Validates a `User.id` reference in a request body or query.
 *
 * Use this — never `@IsUUID()` — for any field that points at a user
 * (`traineeUserId`, `trainerUserId`, `approverUserId`, ...). It checks the shape
 * only; services must still confirm the user and its role/profile in the database.
 */
export function IsUserId(): PropertyDecorator {
  return applyDecorators(
    Matches(USER_ID_REGEX, { message: '$property must be a valid user id' }),
  );
}
