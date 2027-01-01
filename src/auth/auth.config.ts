import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { bearer, jwt } from 'better-auth/plugins';
import { PrismaClient } from '../../prisma/generated/client';
import { prisma } from '../prisma/prisma.client';
import { Env } from '../utils/env';
import { generateReferenceId } from '../utils/reference-id';

const isProduction = Env.nodeEnv === 'production';

/** Cookie name prefix: alphanumeric only (Better Auth / browser-safe). */
function cookiePrefixFromAppName(name: string): string {
  const s = name.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  return (s || 'app').slice(0, 32);
}

function splitName(name: string): { firstName: string; lastName: string } {
  const parts = (name ?? '').trim().split(/\s+/);
  const firstName = parts[0] ?? '';
  const lastName = parts.length > 1 ? parts.slice(1).join(' ') : '';
  return { firstName, lastName };
}

/**
 * Link placed in the email: the portal page when `PASSWORD_RESET_URL` is set,
 * otherwise Better Auth's own callback (which redirects to the `redirectTo` the
 * client supplied, limited to trusted origins).
 */
function passwordResetLink(defaultUrl: string, token: string): string {
  if (!Env.passwordResetUrl) return defaultUrl;
  const link = new URL(Env.passwordResetUrl);
  link.searchParams.set('token', token);
  return link.toString();
}

/** Sends the reset link. Absent when no mail provider is configured. */
export type SendPasswordResetEmail = (params: {
  email: string;
  name: string;
  url: string;
}) => void;

const PASSWORD_RESET_TTL_SECONDS = 30 * 60;

const LOCAL_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:3002',
  'http://localhost:3003',
];

export function createAuth(
  prismaInstance: PrismaClient,
  sendPasswordResetEmail?: SendPasswordResetEmail,
) {
  return betterAuth({
    database: prismaAdapter(prismaInstance, { provider: 'postgresql' }),
    secret: Env.authSecret,
    baseURL: Env.authBaseUrl,
    basePath: '/api/v1/auth/better-auth',
    trustedOrigins: [
      Env.authBaseUrl,
      ...(isProduction ? [] : LOCAL_ORIGINS),
      ...Env.corsOrigins,
    ],
    // Limits are enforced in BetterAuthRateLimitService. The built-in limiter keys on
    // IP alone (3 sign-ins per 10s), which locks out everyone behind the portal proxy.
    rateLimit: { enabled: false },
    emailAndPassword: {
      enabled: true,
      resetPasswordTokenExpiresIn: PASSWORD_RESET_TTL_SECONDS,
      revokeSessionsOnPasswordReset: true,
      // Left undefined without a mail provider, so the endpoint answers
      // "Reset password isn't enabled" instead of promising an email.
      ...(sendPasswordResetEmail && {
        sendResetPassword: async ({ user, url, token }) => {
          // Not awaited: response time and status must not reveal whether the
          // address has an account.
          sendPasswordResetEmail({
            email: user.email,
            name: user.name,
            url: passwordResetLink(url, token),
          });
        },
      }),
    },
    plugins: [
      bearer(),
      jwt({
        jwt: {
          expirationTime: '15m',
          issuer: Env.authBaseUrl,
          audience: Env.authBaseUrl,
          definePayload: ({ user }) => ({
            id: user.id,
            email: user.email,
            role: (user as unknown as { role?: string }).role,
          }),
        },
      }),
    ],
    user: {
      fields: {
        image: 'avatar',
        emailVerified: 'isEmailVerified',
      },
      additionalFields: {
        referenceId: {
          type: 'string',
          required: false, // populated in databaseHooks before create
          input: false,
        },
        firstName: {
          type: 'string',
          required: false,
          input: false,
        },
        lastName: {
          type: 'string',
          required: false,
          input: false,
        },
        authorityBundleId: {
          type: 'string',
          required: false, // populated in databaseHooks before create (default: staff bundle)
          input: false,
        },
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (userData) => {
            const { firstName, lastName } = splitName(
              (userData as { name?: string }).name ?? '',
            );
            const referenceId = await generateReferenceId(
              prismaInstance,
              'user',
              'USR',
            );
            const staffBundle = await prismaInstance.authorityBundle.findFirst({
              where: { slug: 'staff' },
              select: { id: true },
            });
            return {
              data: {
                ...userData,
                referenceId,
                firstName,
                lastName,
                ...(staffBundle && { authorityBundleId: staffBundle.id }),
              },
            };
          },
        },
      },
    },
    advanced: {
      cookiePrefix: cookiePrefixFromAppName(Env.appName),
      useSecureCookies: isProduction,
      cookies: {
        session_token: {
          attributes: {
            sameSite: 'lax',
            secure: isProduction,
          },
        },
      },
    },
  });
}

export type AuthInstance = ReturnType<typeof createAuth>;

export const AUTH_INSTANCE = Symbol('AUTH_INSTANCE');

export const auth = createAuth(prisma);
