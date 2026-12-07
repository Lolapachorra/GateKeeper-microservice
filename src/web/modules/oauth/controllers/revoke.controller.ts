import { Body, Controller, HttpCode, Post, Req, UseFilters } from '@nestjs/common';
import { ApiBasicAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { RevokeTokenUseCase } from '../../../../application/oauth/use-cases/revoke-token.usecase.js';
import { ApiOperationAndResponse } from '../../../swagger/decorators/api-operation.decorator.js';
import { TokenParamsDto } from '../dto/index.js';
import { OAuthValidationFilter } from '../filters/oauth-validation.filter.js';
import { badRequest, FORM, invalidClient } from '../helpers/api-responses.helper.js';
import { clientAuthentication } from '../helpers/client-authentication.helper.js';
import { type OAuthParams, readParam } from '../helpers/params.helper.js';

@ApiTags('OAuth')
@Controller('oauth')
@UseFilters(OAuthValidationFilter)
export class RevokeController {
  constructor(private readonly revokeToken: RevokeTokenUseCase) {}

  @Post('revoke')
  @HttpCode(200)
  @ApiConsumes(FORM)
  @ApiBody({ type: TokenParamsDto })
  @ApiBasicAuth('client')
  @ApiOperationAndResponse({
    summary: 'Token revocation (RFC 7009)',
    description: 'OK (also for unknown tokens)',
    errorResponses: [badRequest, invalidClient],
  })
  async revoke(@Body() body: OAuthParams, @Req() req: Request): Promise<void> {
    await this.revokeToken.execute({ ...clientAuthentication(req, body), token: readParam(body, 'token') });
  }
}
