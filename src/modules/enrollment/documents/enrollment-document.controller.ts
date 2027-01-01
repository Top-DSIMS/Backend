import {
  Body,
  Controller,
  Get,
  Header,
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
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { toFileDownload } from '../../../common/utils/file-download.util';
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
    @Param('enrollmentId', ParseUuidPipe) enrollmentId: string,
  ) {
    const canManage = Boolean(
      user.permissions['enrollment:documents']?.includes('approve'),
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
    @Param('enrollmentId', ParseUuidPipe) enrollmentId: string,
    @Body() dto: CreateEnrollmentDocumentDto,
  ) {
    const canManage = Boolean(
      user.permissions['enrollment:documents']?.includes('approve'),
    );
    return this.documents.addDocument(user.id, enrollmentId, dto, canManage);
  }

  @Get(':documentId/download')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Download the file behind an enrollment document' })
  @ApiParam({ name: 'enrollmentId' })
  @ApiParam({ name: 'documentId', description: 'Enrollment document UUID' })
  @RequirePermission({ resource: 'enrollment:documents', action: 'read' })
  async download(
    @AuthUser() user: AuthSession['user'],
    @Param('enrollmentId', ParseUuidPipe) enrollmentId: string,
    @Param('documentId', ParseUuidPipe) documentId: string,
  ) {
    const canManage = Boolean(
      user.permissions['enrollment:documents']?.includes('approve'),
    );
    const { file, fileName } = await this.documents.downloadDocument(
      user.id,
      enrollmentId,
      documentId,
      canManage,
    );
    return toFileDownload(file, fileName);
  }

  @Patch(':documentId/review')
  @Audit('REVIEW')
  @ApiOperation({ summary: 'Registrar approve/reject an enrollment document' })
  @ApiParam({ name: 'enrollmentId' })
  @ApiParam({ name: 'documentId' })
  @RequirePermission({ resource: 'enrollment:documents', action: 'approve' })
  review(
    @AuthUser() user: AuthSession['user'],
    @Param('enrollmentId', ParseUuidPipe) enrollmentId: string,
    @Param('documentId', ParseUuidPipe) documentId: string,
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
