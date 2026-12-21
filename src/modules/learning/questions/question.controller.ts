import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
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
  canManageQuestions,
  LEARNING_PERMISSIONS,
} from '../shared/learning.constants';
import { CreateQuestionDto } from './dto/create-question.dto';
import { ListQuestionsQueryDto } from './dto/list-questions-query.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { QuestionService } from './question.service';

@ApiTags('Learning — Question Bank')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('learning/questions')
export class QuestionController {
  constructor(private readonly questions: QuestionService) {}

  @Post()
  @Audit('CREATE')
  @ApiOperation({ summary: 'Create a question bank item with options (staff)' })
  @ApiCreatedResponse({ description: 'Question created with options' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.questions,
    action: 'create',
  })
  create(
    @AuthUser() user: AuthSession['user'],
    @Body() dto: CreateQuestionDto,
  ) {
    return this.questions.create(dto, user.id);
  }

  @Get()
  @ApiOperation({
    summary:
      'List question bank items (answer keys and explanations are hidden from trainees)',
  })
  @ApiOkResponse({ description: 'Paginated questions' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.questions,
    action: 'list',
  })
  list(
    @AuthUser() user: AuthSession['user'],
    @Query() query: ListQuestionsQueryDto,
  ) {
    return this.questions.list(query, canManageQuestions(user));
  }

  @Get(':id')
  @ApiOperation({
    summary:
      'Get one question (answer keys and explanations are hidden from trainees)',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.questions,
    action: 'read',
  })
  get(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
  ) {
    return this.questions.getById(id, canManageQuestions(user));
  }

  @Patch(':id')
  @Audit('UPDATE')
  @ApiOperation({ summary: 'Update a question bank item (staff)' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.questions,
    action: 'update',
  })
  update(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateQuestionDto,
  ) {
    return this.questions.update(id, dto);
  }

  @Delete(':id')
  @Audit({ action: 'DELETE', includeBody: false })
  @ApiOperation({
    summary:
      'Deactivate a question bank item while preserving attempt history (staff)',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.questions,
    action: 'delete',
  })
  deactivate(@Param('id', ParseUuidPipe) id: string) {
    return this.questions.deactivate(id);
  }
}
