import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthSession } from '../../../auth/auth.service';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { Audit } from '../../../common/interceptors/audit-log.interceptor';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { CreateEnrollmentDocumentDto } from './dto/create-enrollment-document.dto';
import { ReviewEnrollmentDocumentDto } from './dto/review-enrollment-document.dto';
import { EnrollmentDocumentService } from './enrollment-document.service';

@ApiTags('Enrollment Documents')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('enrollments/:enrollmentId/documents')
export class EnrollmentDocumentController {
  constructor(private readonly documents: EnrollmentDocumentService) {}

  @Get()
  @ApiOperation({ summary: 'List enrollment eligibility documents' })
  @ApiParam({ name: 'enrollmentId' })
  @RequirePermission({ resource: 'enrollment:documents', action: 'read' })
  list(
    @AuthUser() user: AuthSession['user'],
    @Param('enrollmentId') enrollmentId: string,
  ) {
    const canManage = Boolean(
      user.permissions['enrollment:documents']?.includes('approve') ||
      user.permissions['enrollment:documents']?.includes('list'),
    );
    return this.documents.listDocuments(user.id, enrollmentId, canManage);
  }

  @Post()
  @Audit('UPLOAD')
  @ApiOperation({ summary: 'Add an enrollment eligibility document' })
  @ApiParam({ name: 'enrollmentId' })
  @RequirePermission({ resource: 'enrollment:documents', action: 'create' })
  create(
    @AuthUser() user: AuthSession['user'],
    @Param('enrollmentId') enrollmentId: string,
    @Body() dto: CreateEnrollmentDocumentDto,
  ) {
    const canManage = Boolean(
      user.permissions['enrollment:documents']?.includes('approve'),
    );
    return this.documents.addDocument(user.id, enrollmentId, dto, canManage);
  }

  @Patch(':documentId/review')
  @Audit('REVIEW')
  @ApiOperation({ summary: 'Registrar approve/reject an enrollment document' })
  @ApiParam({ name: 'enrollmentId' })
  @ApiParam({ name: 'documentId' })
  @RequirePermission({ resource: 'enrollment:documents', action: 'approve' })
  review(
    @AuthUser() user: AuthSession['user'],
    @Param('enrollmentId') enrollmentId: string,
    @Param('documentId') documentId: string,
    @Body() dto: ReviewEnrollmentDocumentDto,
  ) {
    return this.documents.reviewDocument(
      user.id,
      enrollmentId,
      documentId,
      dto,
    );
  }
}
