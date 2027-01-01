import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';

import { ApiStandardAuthResponses } from '../../common/swagger/standard-api-responses.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { AuthUser } from '../../common/decorators/auth-user.decorator';
import {
  UploadBody,
  UploadedFiles,
} from '../../common/decorators/uploaded-files.decorator';
import { toFileDownload } from '../../common/utils/file-download.util';
import { Audit } from '../../common/interceptors/audit-log.interceptor';
import { FileUploadInterceptor } from '../../common/interceptors/file-upload.interceptor';
import type { AuthSession } from '../../auth/auth.service';
import { ParsedFile } from '../storage/storage-utility.service';
import { DocumentService } from './document.service';
import { BulkDeleteDto } from './dto/bulk-delete.dto';
import { ListDocumentsQueryDto } from './dto/list-documents-query.dto';
import { CreateDocumentDto } from './dto/create-document.dto';
import { CreateFolderDto } from './dto/create-folder.dto';
import { ShareDocumentDto } from './dto/share-document.dto';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { UpdateFolderDto } from './dto/update-folder.dto';
import { UploadDocumentDto } from './dto/upload-document.dto';

@ApiTags('Documents')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('documents')
export class DocumentController {
  constructor(private readonly documentService: DocumentService) {}

  @Get()
  @ApiOperation({ summary: 'List documents, optionally filtered by entity' })
  @ApiQuery({
    name: 'entityId',
    required: false,
    description:
      'Filter by the UUID of the entity the documents are attached to',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Search in name or description',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Max records to return (default 20)',
  })
  @ApiQuery({
    name: 'offset',
    required: false,
    type: Number,
    description: 'Records to skip (default 0)',
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: ['createdAt', 'name', 'updatedAt'],
    description: 'Sort field',
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: ['asc', 'desc'],
    description: 'Sort direction',
  })
  @ApiOkResponse({
    description:
      'Paginated array of documents: { data, total, page, limit, offset }',
  })
  @RequirePermission({ resource: 'document:files', action: 'list' })
  findAll(
    @Query() query: ListDocumentsQueryDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.documentService.findAll(user.id, {
      entityId: query.entityId,
      limit: query.limit,
      offset: query.offset,
      search: query.search,
      securityLevel: query.securityLevel,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });
  }

  @Get('entity/:entityType/:entityId')
  @ApiOperation({ summary: 'List all documents attached to a specific entity' })
  @ApiParam({
    name: 'entityType',
    description: 'Entity type string e.g. Project, Task, User',
    example: 'Project',
  })
  @ApiParam({
    name: 'entityId',
    description: 'Entity UUID',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @ApiOkResponse({ description: 'Array of documents for the entity' })
  @RequirePermission({ resource: 'document:files', action: 'list' })
  findByEntity(
    @Param('entityType') entityType: string,
    @Param('entityId') entityId: string,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.documentService.findByEntity(entityType, entityId, user.id);
  }

  @Get('folders')
  @ApiOperation({ summary: 'List document folders for an entity' })
  @ApiQuery({
    name: 'entityType',
    required: true,
    description: 'Entity type e.g. Project',
    example: 'Project',
  })
  @ApiQuery({
    name: 'entityId',
    required: true,
    description: 'Entity UUID',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @ApiOkResponse({ description: 'Array of folder records' })
  @RequirePermission({ resource: 'document:folders', action: 'list' })
  getFolders(
    @Query('entityType') entityType: string,
    @Query('entityId') entityId: string,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.documentService.getFolders(entityType, entityId, user.id);
  }

  @Get('folders/:id')
  @ApiOperation({ summary: 'Get a folder by ID' })
  @ApiParam({ name: 'id', description: 'Folder UUID' })
  @ApiOkResponse({ description: 'Folder detail with child documents' })
  @ApiNotFoundResponse({ description: 'Folder not found' })
  @RequirePermission({
    resource: 'document:folders',
    action: 'read',
    resourceIdParam: 'id',
  })
  getFolder(@Param('id') id: string, @AuthUser() user: AuthSession['user']) {
    return this.documentService.getFolderById(id, user.id);
  }

  @Get('shared-with-me')
  @ApiOperation({
    summary:
      'List documents shared with the current user (direct or via group)',
  })
  @ApiOkResponse({
    description: 'Array of documents shared with the current user',
  })
  @RequirePermission({ resource: 'document:files', action: 'list' })
  findSharedWithMe(@AuthUser() user: AuthSession['user']) {
    return this.documentService.findSharedWithMe(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single document by ID' })
  @ApiParam({ name: 'id', description: 'Document UUID' })
  @ApiOkResponse({ description: 'Document record with versions' })
  @ApiNotFoundResponse({ description: 'Document not found' })
  @RequirePermission({
    resource: 'document:files',
    action: 'read',
    resourceIdParam: 'id',
  })
  findOne(@Param('id') id: string, @AuthUser() user: AuthSession['user']) {
    return this.documentService.findById(id, user.id);
  }

  @Get(':id/versions')
  @ApiOperation({ summary: 'List all versions of a document' })
  @ApiParam({ name: 'id', description: 'Document UUID' })
  @ApiOkResponse({
    description: 'Array of document version records ordered by version number',
  })
  @ApiNotFoundResponse({ description: 'Document not found' })
  @RequirePermission({
    resource: 'document:files',
    action: 'read',
    resourceIdParam: 'id',
  })
  getVersions(@Param('id') id: string, @AuthUser() user: AuthSession['user']) {
    return this.documentService.getVersions(id, user.id);
  }

  @Get(':id/download')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary: 'Download the latest version of a document, or a named version',
  })
  @ApiParam({ name: 'id', description: 'Document UUID' })
  @ApiQuery({ name: 'versionId', required: false })
  @ApiOkResponse({ description: 'The file, sent as an attachment' })
  @ApiNotFoundResponse({ description: 'Document or stored file not found' })
  @RequirePermission({
    resource: 'document:files',
    action: 'download',
    resourceIdParam: 'id',
  })
  async download(
    @Param('id') id: string,
    @AuthUser() user: AuthSession['user'],
    @Query('versionId') versionId?: string,
  ) {
    const { file, fileName } = await this.documentService.download(
      id,
      user.id,
      versionId,
    );
    return toFileDownload(file, fileName);
  }

  @Get(':id/shares')
  @ApiOperation({ summary: 'List all shares on a document' })
  @ApiParam({ name: 'id', description: 'Document UUID' })
  @ApiOkResponse({ description: 'Array of DocumentShare records' })
  @ApiNotFoundResponse({ description: 'Document not found' })
  @RequirePermission({
    resource: 'document:files',
    action: 'read',
    resourceIdParam: 'id',
  })
  getShares(@Param('id') id: string, @AuthUser() user: AuthSession['user']) {
    return this.documentService.getSharesByDocument(id, user.id);
  }

  @Post('upload')
  @UseInterceptors(FileUploadInterceptor)
  @ApiOperation({
    summary:
      'Upload one or more files and create document records (generates DOC-XXXXXXXX referenceId)',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description:
      'Multipart form: one or more files + metadata fields (entityType, entityId, category, name, description, securityLevel)',
    schema: {
      type: 'object',
      required: ['entityType', 'entityId'],
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'File(s) to upload',
        },
        entityType: { type: 'string', example: 'Project' },
        entityId: { type: 'string', format: 'uuid' },
        category: { type: 'string', example: 'attachments' },
        name: { type: 'string', example: 'Project Charter v1.pdf' },
        description: { type: 'string' },
        securityLevel: {
          type: 'string',
          enum: ['PUBLIC', 'INTERNAL', 'CONFIDENTIAL', 'RESTRICTED'],
        },
        isProjectInitiation: {
          type: 'string',
          enum: ['true', 'false'],
          description: 'Whether this is a project initiating document',
        },
      },
    },
  })
  @ApiOkResponse({
    description: 'Array of created Document records (one per uploaded file)',
  })
  @RequirePermission({ resource: 'document:files', action: 'upload' })
  async upload(
    @UploadedFiles() files: ParsedFile[],
    @UploadBody() body: Record<string, string>,
    @AuthUser() user: AuthSession['user'],
  ) {
    const dto = new UploadDocumentDto();
    dto.entityType = body.entityType;
    dto.entityId = body.entityId;
    dto.category = body.category;
    dto.name = body.name;
    dto.description = body.description;
    dto.securityLevel = body.securityLevel as any;
    dto.isProjectInitiation =
      body.isProjectInitiation === 'true' || body.isProjectInitiation === '1';
    return this.documentService.upload(files, dto, user.id);
  }

  @Post(':id/upload-version')
  @UseInterceptors(FileUploadInterceptor)
  @ApiOperation({
    summary:
      'Upload a new version of an existing document (increments version number)',
  })
  @ApiParam({ name: 'id', description: 'Document UUID' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Multipart form: single file + optional changeNotes field',
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        changeNotes: {
          type: 'string',
          description: 'Description of what changed in this version',
        },
      },
    },
  })
  @ApiOkResponse({ description: 'Created DocumentVersion record' })
  @ApiNotFoundResponse({ description: 'Document not found' })
  @RequirePermission({
    resource: 'document:files',
    action: 'upload',
    resourceIdParam: 'id',
  })
  async addVersion(
    @Param('id') id: string,
    @UploadedFiles() files: ParsedFile[],
    @UploadBody() body: Record<string, string>,
    @AuthUser() user: AuthSession['user'],
  ) {
    const [file] = files;
    return this.documentService.addVersion(id, file, user.id, body.changeNotes);
  }

  @Post()
  @Audit({ action: 'CREATE', entityType: 'Document' })
  @ApiOperation({
    summary: 'Register a document with a pre-existing file URL (no upload)',
  })
  @ApiOkResponse({ description: 'Created document record' })
  @RequirePermission({ resource: 'document:files', action: 'create' })
  create(
    @Body() dto: CreateDocumentDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.documentService.create(dto, user.id);
  }

  @Post('bulk-delete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft-delete multiple documents by referenceId' })
  @ApiOkResponse({ description: 'Deletion result with count and affected IDs' })
  @RequirePermission({ resource: 'document:files', action: 'delete' })
  bulkDelete(
    @Body() dto: BulkDeleteDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.documentService.bulkDelete(dto, user.id);
  }

  @Post(':id/share')
  @ApiOperation({ summary: 'Share a document with a user or group' })
  @ApiParam({ name: 'id', description: 'Document UUID' })
  @ApiOkResponse({ description: 'Created or updated DocumentShare record' })
  @ApiNotFoundResponse({ description: 'Document not found' })
  @RequirePermission({
    resource: 'document:files',
    action: 'share',
    resourceIdParam: 'id',
  })
  shareDocument(
    @Param('id') id: string,
    @Body() dto: ShareDocumentDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.documentService.shareDocument(id, dto, user.id);
  }

  @Patch(':id')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'id',
    entityType: 'Document',
  })
  @ApiOperation({ summary: 'Update document metadata' })
  @ApiParam({ name: 'id', description: 'Document UUID' })
  @ApiOkResponse({ description: 'Updated document record' })
  @ApiNotFoundResponse({ description: 'Document not found' })
  @RequirePermission({
    resource: 'document:files',
    action: 'update',
    resourceIdParam: 'id',
  })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateDocumentDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.documentService.update(id, dto, user.id);
  }

  @Delete('ref/:referenceId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Soft-delete a document by referenceId (ownership checked)',
  })
  @ApiParam({
    name: 'referenceId',
    description: 'Document referenceId e.g. DOC-XXXXXXXX',
  })
  @ApiNoContentResponse({ description: 'Document deleted' })
  @ApiNotFoundResponse({ description: 'Document not found' })
  @RequirePermission({ resource: 'document:files', action: 'delete' })
  deleteByRef(
    @Param('referenceId') referenceId: string,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.documentService.deleteByRef(referenceId, user.id);
  }

  @Delete(':id')
  @Audit({
    action: 'DELETE',
    resourceIdParam: 'id',
    entityType: 'Document',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete a document by UUID' })
  @ApiParam({ name: 'id', description: 'Document UUID' })
  @ApiNoContentResponse({ description: 'Document deleted' })
  @ApiNotFoundResponse({ description: 'Document not found' })
  @RequirePermission({
    resource: 'document:files',
    action: 'delete',
    resourceIdParam: 'id',
  })
  remove(@Param('id') id: string, @AuthUser() user: AuthSession['user']) {
    return this.documentService.remove(id, user.id);
  }

  @Delete(':id/shares/:shareId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke a document share' })
  @ApiParam({ name: 'id', description: 'Document UUID' })
  @ApiParam({ name: 'shareId', description: 'DocumentShare UUID' })
  @ApiNoContentResponse({ description: 'Share revoked' })
  @ApiNotFoundResponse({ description: 'Document or share not found' })
  @RequirePermission({
    resource: 'document:files',
    action: 'share',
    resourceIdParam: 'id',
  })
  revokeShare(
    @Param('id') id: string,
    @Param('shareId') shareId: string,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.documentService.revokeShare(id, shareId, user.id);
  }

  // ── Folders ───────────────────────────────────────────────────────────────

  @Post('folders')
  @ApiOperation({ summary: 'Create a document folder for an entity' })
  @ApiOkResponse({ description: 'Created folder record' })
  @RequirePermission({ resource: 'document:folders', action: 'create' })
  createFolder(
    @Body() dto: CreateFolderDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.documentService.createFolder(dto, user.id);
  }

  @Patch('folders/:id')
  @ApiOperation({ summary: 'Rename or update a folder' })
  @ApiParam({ name: 'id', description: 'Folder UUID' })
  @ApiOkResponse({ description: 'Updated folder record' })
  @ApiNotFoundResponse({ description: 'Folder not found' })
  @RequirePermission({
    resource: 'document:folders',
    action: 'update',
    resourceIdParam: 'id',
  })
  updateFolder(
    @Param('id') id: string,
    @Body() dto: UpdateFolderDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.documentService.updateFolder(id, dto, user.id);
  }

  @Delete('folders/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a folder' })
  @ApiParam({ name: 'id', description: 'Folder UUID' })
  @ApiNoContentResponse({ description: 'Folder deleted' })
  @ApiNotFoundResponse({ description: 'Folder not found' })
  @RequirePermission({
    resource: 'document:folders',
    action: 'delete',
    resourceIdParam: 'id',
  })
  deleteFolder(@Param('id') id: string, @AuthUser() user: AuthSession['user']) {
    return this.documentService.deleteFolder(id, user.id);
  }

  // ── Document Versions ─────────────────────────────────────────────────────

  @Get(':id/versions/:versionId')
  @ApiOperation({ summary: 'Get a single document version by ID' })
  @ApiParam({ name: 'id', description: 'Document UUID' })
  @ApiParam({ name: 'versionId', description: 'DocumentVersion UUID' })
  @ApiOkResponse({ description: 'DocumentVersion record' })
  @ApiNotFoundResponse({ description: 'Document or version not found' })
  @RequirePermission({
    resource: 'document:files',
    action: 'read',
    resourceIdParam: 'id',
  })
  getDocumentVersion(
    @Param('id') id: string,
    @Param('versionId') versionId: string,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.documentService.getDocumentVersion(id, versionId, user.id);
  }

  @Delete(':id/versions/:versionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a document version' })
  @ApiParam({ name: 'id', description: 'Document UUID' })
  @ApiParam({ name: 'versionId', description: 'DocumentVersion UUID' })
  @ApiNoContentResponse({ description: 'Document version deleted' })
  @ApiNotFoundResponse({ description: 'Document or version not found' })
  @RequirePermission({
    resource: 'document:files',
    action: 'delete',
    resourceIdParam: 'id',
  })
  deleteDocumentVersion(
    @Param('id') id: string,
    @Param('versionId') versionId: string,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.documentService.deleteDocumentVersion(id, versionId, user.id);
  }
}
