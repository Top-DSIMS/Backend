import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthSession } from '../../../auth/auth.service';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { LEARNING_PERMISSIONS } from '../shared/learning.constants';
import { LearningPortalService } from './learning-portal.service';

@ApiTags('Learning — Portal')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('learning/portal')
export class LearningPortalController {
  constructor(private readonly portal: LearningPortalService) {}

  @Get()
  @ApiOperation({
    summary:
      'Trainee learning portal: materials filtered by enrollment status and category',
  })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.courses,
    action: 'list',
  })
  get(@AuthUser() user: AuthSession['user']) {
    return this.portal.getPortal(user.id);
  }

  @Get('students')
  @ApiOperation({
    summary: 'Theory teacher list of students and assigned learning progress',
  })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.progress,
    action: 'list',
  })
  students(@AuthUser() user: AuthSession['user']) {
    return this.portal.listTeacherStudents(user.id);
  }
}
