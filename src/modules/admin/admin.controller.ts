import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthSession } from '../../auth/auth.service';
import { AuthUser } from '../../common/decorators/auth-user.decorator';
import { Audit } from '../../common/interceptors/audit-log.interceptor';
import { ApiStandardAuthResponses } from '../../common/swagger/standard-api-responses.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { CreateAdminDto } from './dto/create-admin.dto';
import { ListAdminsQueryDto } from './dto/list-admins-query.dto';
import { UpdateAdminDto } from './dto/update-admin.dto';
import { AdminService } from './admin.service';

@ApiTags('Admins')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@Controller('admins')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission({ resource: 'system:users', action: 'list' })
  @ApiOperation({ summary: 'List all admins' })
  @ApiOkResponse({
    description:
      'Paginated array of admins: { data, total, page, limit, offset }',
  })
  findAll(@Query() query: ListAdminsQueryDto) {
    return this.adminService.findAll({
      search: query.search,
      limit: query.limit,
      offset: query.offset,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:users',
    action: 'read',
    resourceIdParam: 'id',
  })
  @ApiOperation({ summary: 'Get a single admin by ID' })
  @ApiParam({ name: 'id', description: 'Admin record UUID' })
  @ApiOkResponse({ description: 'Admin record' })
  @ApiNotFoundResponse({ description: 'Admin not found' })
  findOne(@Param('id') id: string) {
    return this.adminService.findById(id);
  }

  @Post()
  @Audit({ action: 'CREATE', entityType: 'Admin' })
  @UseGuards(PermissionGuard)
  @RequirePermission({ resource: 'system:users', action: 'create' })
  @ApiOperation({ summary: 'Promote a user to admin' })
  @ApiOkResponse({ description: 'Newly created admin record' })
  create(@Body() dto: CreateAdminDto, @AuthUser() actor: AuthSession['user']) {
    return this.adminService.create(dto.userId, dto.isSuperAdmin, actor);
  }

  @Patch(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:users',
    action: 'update',
    resourceIdParam: 'id',
  })
  @ApiOperation({ summary: 'Update admin privileges' })
  @ApiParam({ name: 'id', description: 'Admin record UUID' })
  @ApiOkResponse({ description: 'Updated admin record' })
  @ApiNotFoundResponse({ description: 'Admin not found' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateAdminDto,
    @AuthUser() actor: AuthSession['user'],
  ) {
    return this.adminService.update(id, dto, actor);
  }

  @Delete(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:users',
    action: 'delete',
    resourceIdParam: 'id',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove admin privileges' })
  @ApiParam({ name: 'id', description: 'Admin record UUID' })
  @ApiNoContentResponse({ description: 'Admin removed' })
  @ApiNotFoundResponse({ description: 'Admin not found' })
  remove(@Param('id') id: string) {
    return this.adminService.remove(id);
  }
}
