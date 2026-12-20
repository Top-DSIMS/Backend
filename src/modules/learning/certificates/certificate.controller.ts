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
  ApiQuery,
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
  canManageCertificates,
  isGlobalCertificateAdmin,
  LEARNING_PERMISSIONS,
} from '../shared/learning.constants';
import { CertificateService } from './certificate.service';
import { IssueCertificateDto } from './dto/issue-certificate.dto';
import { ListCertificatesQueryDto } from './dto/list-certificates-query.dto';
import { RevokeCertificateDto } from './dto/revoke-certificate.dto';

@ApiTags('Learning — Certificates')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('learning')
export class CertificateController {
  constructor(private readonly certificates: CertificateService) {}

  @Post('certificates')
  @Audit('CREATE')
  @ApiOperation({
    summary:
      'Issue a verifiable digital certificate to an eligible trainee (school admin)',
  })
  @ApiCreatedResponse({ description: 'Digital certificate issued' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.certificates,
    action: 'create',
  })
  issue(
    @AuthUser() user: AuthSession['user'],
    @Body() dto: IssueCertificateDto,
  ) {
    return this.certificates.issueCertificate(
      user.id,
      dto,
      isGlobalCertificateAdmin(user),
    );
  }

  @Get('certificates/me')
  @ApiOperation({
    summary: "List the authenticated trainee's digital certificates",
  })
  @ApiOkResponse({ description: 'Paginated certificates' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.certificates,
    action: 'list',
  })
  myCertificates(
    @AuthUser() user: AuthSession['user'],
    @Query() query: ListCertificatesQueryDto,
  ) {
    return this.certificates.getMyCertificates(user.id, query);
  }

  @Get('certificates/history')
  @ApiOperation({
    summary: 'List certificate issuance history for authorized schools (admin)',
  })
  @ApiOkResponse({ description: 'Paginated certificate history' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.certificates,
    action: 'list',
  })
  history(
    @AuthUser() user: AuthSession['user'],
    @Query() query: ListCertificatesQueryDto,
  ) {
    return this.certificates.getHistory(
      user.id,
      query,
      isGlobalCertificateAdmin(user),
    );
  }

  @Get('certificates/:id')
  @ApiOperation({
    summary:
      'Get digital certificate details (owner trainee or authorized school admin)',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.certificates,
    action: 'read',
  })
  getById(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
  ) {
    return this.certificates.getById(
      user.id,
      id,
      isGlobalCertificateAdmin(user),
      canManageCertificates(user),
    );
  }

  @Get('certificates/:id/qr')
  @ApiOperation({
    summary: 'Generate or retrieve the QR code for an issued certificate',
  })
  @ApiParam({ name: 'id' })
  @ApiQuery({ name: 'format', required: false, enum: ['dataUrl', 'svg'] })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.certificates,
    action: 'read',
  })
  getQrCode(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
    @Query('format') format?: string,
  ) {
    const resolvedFormat = format === 'svg' ? 'svg' : 'dataUrl';
    return this.certificates.getQrCode(
      user.id,
      id,
      resolvedFormat,
      isGlobalCertificateAdmin(user),
      canManageCertificates(user),
    );
  }

  @Post('certificates/:id/revoke')
  @Audit('UPDATE')
  @ApiOperation({
    summary: 'Revoke an issued digital certificate (authorized school admin)',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.certificates,
    action: 'update',
  })
  revoke(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: RevokeCertificateDto,
  ) {
    return this.certificates.revokeCertificate(
      user.id,
      id,
      dto,
      isGlobalCertificateAdmin(user),
    );
  }

  @Get('trainees/:traineeProfileId/certificates')
  @ApiOperation({
    summary:
      'List certificates for a trainee (own certificates or authorized school admin)',
  })
  @ApiParam({ name: 'traineeProfileId' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.certificates,
    action: 'list',
  })
  traineeCertificates(
    @AuthUser() user: AuthSession['user'],
    @Param('traineeProfileId', ParseUuidPipe) traineeProfileId: string,
    @Query() query: ListCertificatesQueryDto,
  ) {
    return this.certificates.getTraineeCertificates(
      user.id,
      traineeProfileId,
      query,
      isGlobalCertificateAdmin(user),
      canManageCertificates(user),
    );
  }

  @Get('schools/:branchId/certificates')
  @ApiOperation({
    summary: 'List certificates issued by a specific school/branch (admin)',
  })
  @ApiParam({ name: 'branchId' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.certificates,
    action: 'list',
  })
  schoolCertificates(
    @AuthUser() user: AuthSession['user'],
    @Param('branchId', ParseUuidPipe) branchId: string,
    @Query() query: ListCertificatesQueryDto,
  ) {
    return this.certificates.getSchoolCertificates(
      user.id,
      branchId,
      query,
      isGlobalCertificateAdmin(user),
    );
  }
}
