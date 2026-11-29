import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { PrismaService } from '../../../prisma/prisma.service';

@ApiTags('Financial — Transactions (admin)')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('admin/financial/transactions')
export class AdminFinancialTransactionController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'List all payment transactions' })
  @RequirePermission({ resource: 'transaction:admin', action: 'list' })
  list(@Query() q: PaginationDto) {
    return Promise.all([
      this.prisma.client.financialTransaction.findMany({
        orderBy: { createdAt: 'desc' },
        take: q.limit ?? 20,
        skip: q.offset ?? 0,
        include: { user: { select: { email: true, referenceId: true } } },
      }),
      this.prisma.client.financialTransaction.count(),
    ]).then(([data, total]) => ({ data, total }));
  }

  @Get(':referenceId')
  @ApiOperation({ summary: 'Get transaction by reference' })
  @RequirePermission({ resource: 'transaction:admin', action: 'read' })
  async one(@Param('referenceId') referenceId: string) {
    const row = await this.prisma.client.financialTransaction.findFirst({
      where: { referenceId },
      include: { invoice: true, user: true },
    });
    return row;
  }
}
