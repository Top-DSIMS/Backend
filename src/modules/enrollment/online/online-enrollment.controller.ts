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
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { EnrollmentStatus } from '../../../../prisma/generated/client';
import type { AuthSession } from '../../../auth/auth.service';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { Audit } from '../../../common/interceptors/audit-log.interceptor';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { CreateOnlineEnrollmentDto } from './dto/create-online-enrollment.dto';
import { OnlineEnrollmentService } from './online-enrollment.service';

@ApiTags('Enrollments')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('enrollments')
export class OnlineEnrollmentController {
  constructor(private readonly online: OnlineEnrollmentService) {}

  @Post()
  @Audit('CREATE')
  @ApiOperation({ summary: 'Create an online (self-service) enrollment' })
  @RequirePermission({ resource: 'enrollment:enrollments', action: 'create' })
  create(
    @AuthUser() user: AuthSession['user'],
    @Body() dto: CreateOnlineEnrollmentDto,
  ) {
    return this.online.create(user.id, dto);
  }

  @Get()
  @ApiOperation({
    summary: 'List enrollments (own for trainees; all if manage permission)',
  })
  @ApiQuery({ name: 'status', required: false, enum: EnrollmentStatus })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  @ApiOkResponse({ description: 'Paginated enrollments' })
  @RequirePermission({ resource: 'enrollment:enrollments', action: 'list' })
  list(
    @AuthUser() user: AuthSession['user'],
    @Query('status') status?: EnrollmentStatus,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    const canManage = Boolean(
      user.permissions['enrollment:enrollments']?.includes('approve') ||
      user.permissions['enrollment:walk-in']?.includes('create'),
    );
    return this.online.listForActor(user.id, {
      status,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
      all: canManage,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get enrollment by id' })
  @ApiParam({ name: 'id' })
  @RequirePermission({ resource: 'enrollment:enrollments', action: 'read' })
  get(@AuthUser() user: AuthSession['user'], @Param('id') id: string) {
    const canManage = Boolean(
      user.permissions['enrollment:enrollments']?.includes('approve') ||
      user.permissions['enrollment:walk-in']?.includes('create'),
    );
    return this.online.getForActor(user.id, id, canManage);
  }
}
