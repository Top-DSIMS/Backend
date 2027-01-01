import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  AuthRefreshResponseDto,
  AuthRegisterLoginResponseDto,
} from './dto/auth-session-response.dto';
import { LoginAuthDto } from './dto/login-auth.dto';
import { RefreshAuthDto } from './dto/refresh-auth.dto';
import { RegisterAuthDto } from './dto/register-auth.dto';
import { RegisterTraineeAuthDto } from './dto/register-trainee-auth.dto';
import { SkipThrottle } from '@nestjs/throttler';
import { FastifyReply, FastifyRequest } from 'fastify';
import { Audit } from '../common/interceptors/audit-log.interceptor';
import { Public } from '../common/decorators/public.decorator';
import { ApiOkEnvelope } from '../common/swagger/api-envelope.decorator';
import { AuthRateLimitGuard } from './auth-rate-limit.guard';
import { AuthService } from './auth.service';

function requestToHeaders(req: FastifyRequest): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value !== undefined && value !== '') {
      headers.set(
        key,
        Array.isArray(value) ? value.join(', ') : (value as string),
      );
    }
  }
  return headers;
}

function applyAuthHeadersToResponse(headers: Headers, res: FastifyReply): void {
  const setCookies = headers.getSetCookie?.();
  if (setCookies?.length) {
    for (const cookie of setCookies) {
      void res.header('Set-Cookie', cookie);
    }
  }
}

@ApiTags('Auth')
@Public()
/** Limits are per account/session rather than the global per-user throttle. */
@SkipThrottle({ short: true })
@UseGuards(AuthRateLimitGuard)
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @Audit('REGISTER')
  @ApiOperation({
    summary: 'Register a student account',
    description:
      'Public. Always creates a student; same as `/auth/register/trainee` without the optional fields. Staff accounts are created by an admin with `POST /admins/users`.',
  })
  @ApiBody({ type: RegisterAuthDto })
  @ApiBadRequestResponse({
    description:
      'Validation failed, registration disabled, or email already registered',
  })
  @ApiOkEnvelope(
    AuthRegisterLoginResponseDto,
    'Registration successful — returns user and tokens',
  )
  async register(
    @Body() body: RegisterAuthDto,
    @Res({ passthrough: true }) res: FastifyReply,
  ) {
    const { data, headers } = await this.authService.signUpTrainee(body);
    applyAuthHeadersToResponse(headers, res);
    return data;
  }

  @Post('register/trainee')
  @Audit('REGISTER')
  @ApiOperation({
    summary: 'Register a trainee account (Better Auth + TraineeProfile)',
  })
  @ApiBody({ type: RegisterTraineeAuthDto })
  @ApiBadRequestResponse({
    description: 'Validation failed, registration disabled, or email taken',
  })
  @ApiOkEnvelope(
    AuthRegisterLoginResponseDto,
    'Trainee registration successful — returns user and tokens',
  )
  async registerTrainee(
    @Body() body: RegisterTraineeAuthDto,
    @Res({ passthrough: true }) res: FastifyReply,
  ) {
    const { data, headers } = await this.authService.signUpTrainee(body);
    applyAuthHeadersToResponse(headers, res);
    return data;
  }

  @Post('login')
  @ApiOperation({ summary: 'Sign in with email and password' })
  @ApiBody({ type: LoginAuthDto })
  @ApiOkEnvelope(
    AuthRegisterLoginResponseDto,
    'Login successful — returns user and tokens',
  )
  @ApiUnauthorizedResponse({ description: 'Invalid credentials' })
  @Audit('LOGIN')
  async login(
    @Body() body: LoginAuthDto,
    @Res({ passthrough: true }) res: FastifyReply,
  ) {
    const result = await this.authService.signInEmail(body);
    applyAuthHeadersToResponse(result.headers, res);
    return result.data;
  }

  @Post('logout')
  @Audit('LOGOUT')
  @ApiOperation({ summary: 'Sign out the current session' })
  @ApiOkEnvelope(AuthRefreshResponseDto, 'Logout successful')
  async logout(
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) res: FastifyReply,
  ) {
    const headers = requestToHeaders(req);
    const outHeaders = await this.authService.signOut(headers);
    applyAuthHeadersToResponse(outHeaders, res);
    return { success: true };
  }

  @Post('refresh')
  @ApiOperation({ summary: 'Exchange a refresh token for a new access token' })
  @ApiBody({ type: RefreshAuthDto })
  @ApiOkEnvelope(AuthRefreshResponseDto, 'New access token issued')
  @ApiUnauthorizedResponse({ description: 'Invalid or expired refresh token' })
  async refresh(
    @Body() body: RefreshAuthDto,
  ): Promise<{ accessToken: string; expiresIn: number }> {
    const { refreshToken } = body;
    try {
      return await this.authService.refreshTokens(refreshToken.trim());
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  @Get('session')
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Get the current session and user from the bearer token',
  })
  @ApiOkResponse({
    description: 'Active session details',
    schema: {
      example: {
        user: {
          id: 'uuid',
          email: 'admin@top-ds-ims.local',
          name: 'Kalab Amssalu',
          referenceId: 'SYN-USR-00001',
        },
        session: {
          id: 'session-uuid',
          userId: 'uuid',
          expiresAt: '2026-03-27T10:00:00.000Z',
        },
      },
    },
  })
  @ApiUnauthorizedResponse({ description: 'Not authenticated' })
  async session(@Req() req: FastifyRequest) {
    const headers = requestToHeaders(req);
    const session = await this.authService.getSession(headers);
    if (!session) {
      throw new UnauthorizedException('Not authenticated');
    }
    return {
      user: session.user,
      session: {
        id: session.session.id,
        userId: session.session.userId,
        expiresAt: session.session.expiresAt,
      },
    };
  }
}
