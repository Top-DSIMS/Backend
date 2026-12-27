import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthSession } from '../../../auth/auth.service';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { QuoteEnrollmentDto } from './dto/quote-enrollment.dto';
import { EnrollmentPricingService } from './enrollment-pricing.service';

@ApiTags('Enrollment Pricing')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('enrollment-pricing')
export class EnrollmentPricingController {
  constructor(private readonly pricing: EnrollmentPricingService) {}

  @Get('rules')
  @ApiOperation({ summary: 'List active pricing rules' })
  @ApiQuery({ name: 'branchId', required: false })
  @RequirePermission({ resource: 'enrollment:pricing', action: 'list' })
  listRules(@Query('branchId') branchId?: string) {
    return this.pricing.listActiveRules(branchId);
  }

  @Post('quote')
  @ApiOperation({
    summary: 'Quote locked enrollment price with promo and referral discounts',
  })
  @RequirePermission({ resource: 'enrollment:pricing', action: 'read' })
  quote(
    @AuthUser() user: AuthSession['user'],
    @Body() dto: QuoteEnrollmentDto,
  ) {
    return this.pricing.quote({
      ...dto,
      inviteeUserId: user.id,
    });
  }
}
