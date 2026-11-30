import { Controller, Get } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthUser } from '../common/decorators/auth-user.decorator';
import type { AuthSession } from './auth.service';

@ApiTags('Me')
@ApiBearerAuth('access-token')
@ApiUnauthorizedResponse({
  description: 'Missing or invalid bearer token / session',
})
@Controller('me')
export class MeController {
  @Get()
  @ApiOperation({ summary: 'Get the authenticated user from the bearer token' })
  @ApiOkResponse({
    description: 'Authenticated user object',
    schema: {
      example: {
        user: {
          id: 'uuid',
          email: 'admin@top-ds-ims.local',
          name: 'Kalab Amssalu',
          referenceId: 'SYN-USR-00001',
          emailVerified: true,
          image: null,
        },
      },
    },
  })
  me(@AuthUser() user: AuthSession['user']) {
    return { user };
  }
}
