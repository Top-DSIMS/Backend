import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthSession } from '../../../auth/auth.service';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { Audit } from '../../../common/interceptors/audit-log.interceptor';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import {
  canAdministerPracticalAssessments,
  LEARNING_PERMISSIONS,
} from '../shared/learning.constants';
import { CreatePracticalAssessmentDto } from './dto/create-practical-assessment.dto';
import { ListPracticalAssessmentsQueryDto } from './dto/list-practical-assessments-query.dto';
import { SubmitPracticalAssessmentDto } from './dto/submit-practical-assessment.dto';
import { PracticalAssessmentService } from './practical-assessment.service';

@ApiTags('Learning — Practical Assessments')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('learning')
export class PracticalAssessmentController {
  constructor(private readonly assessments: PracticalAssessmentService) {}

  @Post('practical-assessments')
  @Audit('CREATE')
  @ApiOperation({
    summary:
      'Start a practical driving assessment for a trainee and training session (trainer/admin)',
  })
  @ApiCreatedResponse({ description: 'Practical assessment created in DRAFT' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.practicalAssessments,
    action: 'create',
  })
  create(
    @AuthUser() user: AuthSession['user'],
    @Body() dto: CreatePracticalAssessmentDto,
  ) {
    return this.assessments.createAssessment(
      user.id,
      dto,
      canAdministerPracticalAssessments(user),
    );
  }

  @Get('practical-assessments/me')
  @ApiOperation({
    summary:
      "List the authenticated trainee's submitted practical driving assessments",
  })
  @ApiOkResponse({ description: 'Paginated practical assessment history' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.practicalAssessments,
    action: 'list',
  })
  myHistory(
    @AuthUser() user: AuthSession['user'],
    @Query() query: ListPracticalAssessmentsQueryDto,
  ) {
    return this.assessments.getMyHistory(user.id, query);
  }

  @Get('practical-assessments/:id')
  @ApiOperation({
    summary:
      'Get a practical assessment (assigned trainer, admin, or owning trainee once submitted)',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.practicalAssessments,
    action: 'read',
  })
  getById(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
  ) {
    return this.assessments.getById(
      user.id,
      id,
      canAdministerPracticalAssessments(user),
    );
  }

  @Post('practical-assessments/:id/submit')
  @Audit({ action: 'UPDATE', includeBody: false })
  @ApiOperation({
    summary:
      'Submit competency evaluations and calculate practical assessment score server-side',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.practicalAssessments,
    action: 'update',
  })
  submit(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: SubmitPracticalAssessmentDto,
  ) {
    return this.assessments.submitAssessment(
      user.id,
      id,
      dto,
      canAdministerPracticalAssessments(user),
    );
  }

  @Get('practical-assessments/:id/result')
  @ApiOperation({
    summary: 'Retrieve scored results for a submitted practical assessment',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.practicalAssessments,
    action: 'read',
  })
  getResult(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
  ) {
    return this.assessments.getResult(
      user.id,
      id,
      canAdministerPracticalAssessments(user),
    );
  }

  @Get('trainees/:traineeProfileId/practical-assessments')
  @ApiOperation({
    summary:
      "Retrieve a trainee's practical driving assessment history (own, assigned trainer, or admin)",
  })
  @ApiParam({ name: 'traineeProfileId' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.practicalAssessments,
    action: 'list',
  })
  traineeHistory(
    @AuthUser() user: AuthSession['user'],
    @Param('traineeProfileId', ParseUuidPipe) traineeProfileId: string,
    @Query() query: ListPracticalAssessmentsQueryDto,
  ) {
    return this.assessments.getTraineeHistory(
      user.id,
      traineeProfileId,
      query,
      canAdministerPracticalAssessments(user),
    );
  }
}
