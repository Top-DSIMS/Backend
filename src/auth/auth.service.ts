import {
  BadRequestException,
  HttpException,
  Inject,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { LoggerService } from '../logger/logger.service';
import { PrismaService } from '../prisma/prisma.service';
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
  constructor(
    @Inject(AUTH_INSTANCE) private readonly auth: AuthInstance,
    private readonly logger: LoggerService,
    private readonly prisma: PrismaService,
    private readonly notificationDispatcher: NotificationDispatcherService,
    private readonly authUserLoader: AuthUserLoaderService,
  ) {}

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
        body,
        returnHeaders: true,
      });
    } catch (err) {
      this.logger.error(
        `Sign-up failed for ${body.email}: ${err instanceof Error ? err.message : String(err)}`,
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
    this.logger.log(`User registered: ${user.email}`, 'AuthService');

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
          `Welcome notification failed for ${user.email}: ${String(err)}`,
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
      this.logger.warn(`Failed login attempt: ${body.email}`, 'AuthService');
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

    if (body.fcmToken) {
      await this.prisma.client.user.update({
        where: { id: user.id },
        data: { fcmToken: body.fcmToken },
      });
    }

    const accessToken = await fetchAccessToken(this.auth, sessionToken);
    this.logger.log(`Successful login: ${user.email}`, 'AuthService');

    const fullUser = await this.authUserLoader.getAuthUserById(user.id);
    if (!fullUser) {
      throw new Error('User not found after sign-in');
    }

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

  async getSession(headers: Headers): Promise<AuthSession | null> {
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
      authorityBundle: null,
      permissions: {},
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
