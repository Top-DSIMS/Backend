import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { IS_PUBLIC_KEY } from '../common/decorators/public.decorator';
import { Env } from '../utils/env';
import { AuthService, AuthSession } from './auth.service';
import { AuthUserLoaderService } from './auth-user.loader';

export type RequestWithUser = {
  headers: Record<string, string | string[] | undefined>;
  user: AuthSession['user'];
  [key: string]: unknown;
};

@Injectable()
export class BetterAuthGuard implements CanActivate {
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;

  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
    private readonly authUserLoader: AuthUserLoaderService,
  ) {
    const baseUrl = Env.authBaseUrl.replace(/\/$/, '');
    this.jwks = createRemoteJWKSet(new URL(`${baseUrl}/jwks`));
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const headers = new Headers();
    for (const [key, value] of Object.entries(request.headers)) {
      if (value !== undefined && value !== '') {
        headers.set(key, Array.isArray(value) ? value.join(', ') : value);
      }
    }

    const session = await this.authService.getSession(headers);
    if (session) {
      request.user = session.user;
      return true;
    }

    const authHeader = request.headers['authorization'];
    const rawHeader = Array.isArray(authHeader)
      ? authHeader[0]
      : (authHeader ?? '');
    const bearerToken = rawHeader.startsWith('Bearer ')
      ? rawHeader.slice(7).trim()
      : null;

    if (!bearerToken) {
      throw new UnauthorizedException('Not authenticated');
    }

    const user = await this.verifyJwtAndLoadUser(bearerToken);
    if (!user) {
      throw new UnauthorizedException('Not authenticated');
    }
    request.user = user;
    return true;
  }

  private async verifyJwtAndLoadUser(
    token: string,
  ): Promise<AuthSession['user'] | null> {
    try {
      const baseUrl = Env.authBaseUrl.replace(/\/$/, '');
      const { payload } = await jwtVerify(token, this.jwks, {
        issuer: baseUrl,
        audience: baseUrl,
      });
      const userId = payload.sub;
      if (!userId || typeof userId !== 'string') return null;
      return this.authUserLoader.getAuthUserById(userId);
    } catch {
      return null;
    }
  }
}
