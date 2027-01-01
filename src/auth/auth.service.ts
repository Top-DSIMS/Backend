import { createHash } from 'crypto';
import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DsimsOperationalRole } from '../../prisma/generated/client';
import { maskEmail } from '../common/utils/mask-email.util';
import { LoggerService } from '../logger/logger.service';
import { PrismaService } from '../prisma/prisma.service';
import { generateReferenceId } from '../utils/reference-id';
import { AUTH_INSTANCE, type AuthInstance } from './auth.config';
import { AuthUserLoaderService } from './auth-user.loader';
import {
  NotificationChannel,
  NotificationDispatcherService,
} from '../modules/notification/notification-dispatcher.service';

interface BetterAuthAPIError extends Error {
  status: string;
  statusCode: number;
  body?: { message?: string; code?: string };
}

function isBetterAuthAPIError(err: unknown): err is BetterAuthAPIError {
  return (
    err instanceof Error &&
    (err as BetterAuthAPIError).name === 'APIError' &&
    typeof (err as BetterAuthAPIError).statusCode === 'number'
  );
}

function toHttpException(err: unknown): HttpException {
  if (isBetterAuthAPIError(err)) {
    const message = err.body?.message ?? err.message ?? 'Authentication error';
    if (err.statusCode === 400) return new BadRequestException(message);
    if (err.statusCode === 422)
      return new UnprocessableEntityException(message);
    return new HttpException(message, err.statusCode);
  }
  return new InternalServerErrorException(
    err instanceof Error ? err.message : 'Internal server error',
  );
}

const ACCESS_TOKEN_EXPIRES_IN_SECONDS = 15 * 60; // 15m

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

async function fetchAccessToken(
  authInstance: AuthInstance,
  sessionToken: string,
): Promise<string> {
  const response = await authInstance.api.getToken({
    headers: new Headers({ Authorization: `Bearer ${sessionToken}` }),
  });
  const token = (response as unknown as { token?: string })?.token;
  if (!token) {
    throw new Error('Token response did not contain a token');
  }
  return token;
}

/** Permission map: resourceSlug -> array of action slugs (UI-ready at login) */
export type SessionPermissionsMap = Record<string, string[]>;

export interface AuthSession {
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    image: string | null;
    referenceId: string | null;
    role: string;
    onboardingCompleted: boolean;
    hasTraineeProfile: boolean;
    authorityBundle: {
      id: string;
      name: string;
      slug: string | null;
      scopeType: string;
    } | null;
    permissions: SessionPermissionsMap;
    createdAt: Date;
    updatedAt: Date;
  };
  session: {
    id: string;
    userId: string;
    token: string;
    expiresAt: Date;
    createdAt: Date;
    updatedAt: Date;
  };
}

@Injectable()
export class AuthService {
  private readonly pendingSessions = new Map<
    string,
    Promise<AuthSession | null>
  >();

  constructor(
    @Inject(AUTH_INSTANCE) private readonly auth: AuthInstance,
    private readonly logger: LoggerService,
    private readonly prisma: PrismaService,
    private readonly notificationDispatcher: NotificationDispatcherService,
    private readonly authUserLoader: AuthUserLoaderService,
  ) {}

  /**
   * Creates the account only. It always starts with the student bundle; callers
   * that create staff must check the actor and then grant the staff role.
   */
  async signUpEmail(body: {
    email: string;
    password: string;
    name: string;
  }): Promise<{
    data: { user: AuthSession['user']; tokens: TokenPair };
    headers: Headers;
  }> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let result: any;
    try {
      result = await this.auth.api.signUpEmail({
        // Better Auth accepts plain objects only, not DTO class instances.
        body: { name: body.name, email: body.email, password: body.password },
        returnHeaders: true,
      });
    } catch (err) {
      this.logger.error(
        `Sign-up failed for ${maskEmail(body.email)}: ${err instanceof Error ? err.message : String(err)}`,
        undefined,
        'AuthService',
      );
      throw toHttpException(err);
    }

    const user = result.response.user;
    let sessionToken = result.headers.get('set-auth-token');
    if (!sessionToken) {
      const session = await this.auth.api.getSession({
        headers: result.headers,
      });
      sessionToken = session?.session?.token ?? null;
    }
    if (!sessionToken) {
      throw new Error('Could not obtain session token from sign-up response');
    }
    const accessToken = await fetchAccessToken(this.auth, sessionToken);
    this.logger.log(`User registered: ${user.id}`, 'AuthService');

    const fullUser = await this.authUserLoader.getAuthUserById(user.id);
    if (!fullUser) {
      throw new Error('User not found after sign-up');
    }

    // Fire-and-forget welcome notification — never block the sign-up response
    this.notificationDispatcher
      .dispatch({
        recipientId: user.id,
        title: 'Welcome to TOP-DS-IMS!',
        content: `Hi ${user.name ?? user.email}, welcome aboard! Your account is ready.`,
        html: `<p>Hi <strong>${user.name ?? user.email}</strong>,</p><p>Welcome to <strong>TOP-DS-IMS</strong>! Your account has been created successfully.</p><p>Start collaborating with your team today.</p>`,
        entityType: 'USER',
        entityId: user.id,
        channels: [
          NotificationChannel.IN_APP,
          NotificationChannel.EMAIL,
          NotificationChannel.PUSH,
        ],
      })
      .catch((err) =>
        this.logger.error(
          `Welcome notification failed for ${user.id}: ${String(err)}`,
          undefined,
          'AuthService',
        ),
      );

    return {
      data: {
        user: fullUser,
        tokens: {
          accessToken,
          refreshToken: sessionToken,
          expiresIn: ACCESS_TOKEN_EXPIRES_IN_SECONDS,
        },
      },
      headers: result.headers,
    };
  }

  /**
   * Public trainee signup: Better Auth account + TraineeProfile + optional
   * branch membership + trainee authority bundle.
   */
  async signUpTrainee(body: {
    email: string;
    password: string;
    name: string;
    phoneNumber?: string;
    branchId?: string;
  }): Promise<{
    data: { user: AuthSession['user']; tokens: TokenPair };
    headers: Headers;
  }> {
    const settings = await this.prisma.client.systemSettings.findFirst();
    if (settings && settings.allowRegistration === false) {
      throw new ForbiddenException('Public registration is currently disabled');
    }

    if (body.branchId) {
      const branch = await this.prisma.client.branch.findFirst({
        where: { id: body.branchId, deletedAt: null, isActive: true },
      });
      if (!branch) {
        throw new BadRequestException('Invalid or inactive branch');
      }
    }

    const { data, headers } = await this.signUpEmail({
      email: body.email,
      password: body.password,
      name: body.name,
    });

    const traineeBundle = await this.prisma.client.authorityBundle.findFirst({
      where: { slug: 'trainee' },
    });

    await this.prisma.client.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: data.user.id },
        data: {
          phoneNumber: body.phoneNumber,
          onboardingCompleted: false,
          ...(traineeBundle ? { authorityBundleId: traineeBundle.id } : {}),
        },
      });

      const existingProfile = await tx.traineeProfile.findUnique({
        where: { userId: data.user.id },
      });
      if (!existingProfile) {
        const referenceId = await generateReferenceId(
          tx as never,
          'traineeProfile',
          'TRN',
        );
        await tx.traineeProfile.create({
          data: {
            referenceId,
            userId: data.user.id,
          },
        });
      }

      if (body.branchId) {
        await tx.branchMembership.upsert({
          where: {
            branchId_userId_role: {
              branchId: body.branchId,
              userId: data.user.id,
              role: DsimsOperationalRole.TRAINEE,
            },
          },
          update: { isActive: true, isPrimary: true },
          create: {
            branchId: body.branchId,
            userId: data.user.id,
            role: DsimsOperationalRole.TRAINEE,
            isPrimary: true,
            isActive: true,
          },
        });
      }
    });

    const fullUser = await this.authUserLoader.getAuthUserById(data.user.id);
    if (!fullUser) {
      throw new Error('User not found after trainee sign-up');
    }

    return {
      data: {
        user: fullUser,
        tokens: data.tokens,
      },
      headers,
    };
  }

  async signInEmail(body: {
    email: string;
    password: string;
    fcmToken?: string;
  }): Promise<{
    data: { user: AuthSession['user']; tokens: TokenPair };
    headers: Headers;
  }> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let result: any;
    try {
      result = await this.auth.api.signInEmail({
        body: { email: body.email, password: body.password },
        returnHeaders: true,
      });
    } catch (err) {
      this.logger.warn(
        `Failed login attempt: ${maskEmail(body.email)}`,
        'AuthService',
      );
      throw toHttpException(err);
    }

    const user = result.response.user;
    let sessionToken = result.headers.get('set-auth-token');
    if (!sessionToken) {
      const session = await this.auth.api.getSession({
        headers: result.headers,
      });
      sessionToken = session?.session?.token ?? null;
    }
    if (!sessionToken) {
      throw new Error('Could not obtain session token from sign-in response');
    }

    const fullUser = await this.authUserLoader.getAuthUserById(user.id);
    if (!fullUser) {
      await this.auth.api
        .signOut({
          headers: new Headers({ Authorization: `Bearer ${sessionToken}` }),
        })
        .catch(() => undefined);
      throw new ForbiddenException('This account is not active');
    }

    if (body.fcmToken) {
      await this.prisma.client.user.update({
        where: { id: user.id },
        data: { fcmToken: body.fcmToken },
      });
    }

    const accessToken = await fetchAccessToken(this.auth, sessionToken);
    this.logger.log(`Successful login: ${user.id}`, 'AuthService');

    return {
      data: {
        user: fullUser,
        tokens: {
          accessToken,
          refreshToken: sessionToken,
          expiresIn: ACCESS_TOKEN_EXPIRES_IN_SECONDS,
        },
      },
      headers: result.headers,
    };
  }

  async signOut(headers: Headers): Promise<Headers> {
    const result = await this.auth.api.signOut({
      headers,
      returnHeaders: true,
    });
    return result.headers;
  }

  /**
   * Loads the session and its user. A dashboard opens with a burst of parallel
   * requests carrying the same credentials; those share one in-flight lookup.
   * Nothing is kept once it settles, so revocation still applies immediately.
   */
  getSession(headers: Headers): Promise<AuthSession | null> {
    const key = createHash('sha256')
      .update(
        `${headers.get('authorization') ?? ''}\n${headers.get('cookie') ?? ''}`,
      )
      .digest('hex');
    const pending = this.pendingSessions.get(key);
    if (pending) return pending;
    const lookup = this.loadSession(headers).finally(() =>
      this.pendingSessions.delete(key),
    );
    this.pendingSessions.set(key, lookup);
    return lookup;
  }

  private async loadSession(headers: Headers): Promise<AuthSession | null> {
    const session = await this.auth.api.getSession({ headers });
    if (!session?.session?.userId) return null;
    const dbUser = await this.authUserLoader.getAuthUserById(
      session.session.userId,
    );
    if (!dbUser) return null;
    return {
      ...session,
      user: dbUser,
    } as AuthSession;
  }

  async refreshTokens(refreshToken: string): Promise<{
    accessToken: string;
    expiresIn: number;
  }> {
    const headers = new Headers({
      Authorization: `Bearer ${refreshToken}`,
    });
    const session = await this.getSession(headers);
    if (!session) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
    const accessToken = await fetchAccessToken(this.auth, refreshToken);
    return {
      accessToken,
      expiresIn: ACCESS_TOKEN_EXPIRES_IN_SECONDS,
    };
  }

  private sanitizeUser(
    user: Pick<
      AuthSession['user'],
      'id' | 'name' | 'email' | 'emailVerified' | 'createdAt' | 'updatedAt'
    > & { image?: string | null; role?: string },
    referenceId: string | null = null,
    dbRole?: string | null,
  ): AuthSession['user'] {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      image: user.image ?? null,
      referenceId,
      role: dbRole ?? user.role ?? 'USER',
      onboardingCompleted: false,
      hasTraineeProfile: false,
      authorityBundle: null,
      permissions: {},
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
