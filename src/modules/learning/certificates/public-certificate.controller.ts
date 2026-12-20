import { Controller, Get, Headers, Ip, Param } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../../../common/decorators/public.decorator';
import { CertificateService } from './certificate.service';

@ApiTags('Learning — Public Certificate Verification')
@Controller('learning/certificates')
export class PublicCertificateController {
  constructor(private readonly certificates: CertificateService) {}

  @Public()
  @Get('verify/:token')
  @ApiOperation({
    summary:
      'Publicly verify a digital certificate using its QR verification token (no authentication required)',
  })
  @ApiParam({
    name: 'token',
    description: 'Cryptographically random public verification token',
  })
  @ApiOkResponse({
    description:
      'Public certificate verification result without private user data',
  })
  verify(
    @Param('token') token: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.certificates.verifyPublic(token, ip, userAgent);
  }
}
