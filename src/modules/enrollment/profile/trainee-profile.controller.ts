import { Body, Controller, Get, Patch, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthSession } from '../../../auth/auth.service';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { Audit } from '../../../common/interceptors/audit-log.interceptor';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { CreateGuardianLinkDto } from './dto/create-guardian-link.dto';
import { UpdateTraineeProfileDto } from './dto/update-trainee-profile.dto';
import { TraineeProfileService } from './trainee-profile.service';

@ApiTags('Trainee Profile')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('trainee')
export class TraineeProfileController {
  constructor(private readonly profiles: TraineeProfileService) {}

  @Get('profile')
  @ApiOperation({ summary: 'Get current trainee profile (creates if missing)' })
  @ApiOkResponse({ description: 'Trainee profile' })
  @RequirePermission({ resource: 'enrollment:profile', action: 'read' })
  getProfile(@AuthUser() user: AuthSession['user']) {
    return this.profiles.getOrCreateProfile(user.id);
  }

  @Patch('profile')
  @Audit('UPDATE')
  @ApiOperation({ summary: 'Complete / update trainee onboarding profile' })
  @RequirePermission({ resource: 'enrollment:profile', action: 'update' })
  updateProfile(
    @AuthUser() user: AuthSession['user'],
    @Body() dto: UpdateTraineeProfileDto,
  ) {
    return this.profiles.updateProfile(user.id, dto);
  }

  @Post('guardian')
  @Audit('CREATE')
  @ApiOperation({ summary: 'Link a guardian for a minor trainee' })
  @RequirePermission({ resource: 'enrollment:profile', action: 'create' })
  linkGuardian(
    @AuthUser() user: AuthSession['user'],
    @Body() dto: CreateGuardianLinkDto,
  ) {
    return this.profiles.linkGuardian(user.id, dto);
  }
}
