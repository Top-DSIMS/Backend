import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../../common/swagger/standard-api-responses.decorator';
import { ChapaService } from './chapa.service';

@ApiTags('Financial — Chapa')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('financial/chapa')
export class ChapaBanksController {
  constructor(private readonly chapa: ChapaService) {}

  @Get('banks')
  @ApiOperation({ summary: 'List Chapa banks' })
  @RequirePermission({ resource: 'wallet:own', action: 'read' })
  banks() {
    return this.chapa.listBanks();
  }
}
