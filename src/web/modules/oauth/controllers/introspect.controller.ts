import { Body, Controller, Header, HttpCode, Post, Req, UseFilters } from '@nestjs/common';
import { ApiBasicAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { IntrospectTokenUseCase } from '../../../../application/oauth/use-cases/introspect-token.usecase.js';
import { ApiOperationAndResponse } from '../../../swagger/decorators/api-operation.decorator.js';
import { IntrospectionResponseDto, TokenParamsDto } from '../dto/index.js';
import { OAuthValidationFilter } from '../filters/oauth-validation.filter.js';
import { badRequest, FORM, invalidClient } from '../helpers/api-responses.helper.js';
import { clientAuthentication } from '../helpers/client-authentication.helper.js';
import { type OAuthParams, readParam } from '../helpers/params.helper.js';

@ApiTags('OAuth')
@Controller('oauth')
@UseFilters(OAuthValidationFilter)
export class IntrospectController {
  constructor(private readonly introspectToken: IntrospectTokenUseCase) {}

  @Post('introspect')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiConsumes(FORM)
  @ApiBody({ type: TokenParamsDto })
  @ApiBasicAuth('client')
  @ApiOperationAndResponse({
    summary: 'Token introspection (RFC 7662), confidential clients only',
    description: 'OK',
    type: IntrospectionResponseDto,
    errorResponses: [badRequest, invalidClient],
  })
  introspect(@Body() body: OAuthParams, @Req() req: Request): Promise<IntrospectionResponseDto> {
    return this.introspectToken.execute({
      ...clientAuthentication(req, body),
      token: readParam(body, 'token'),
      tokenTypeHint: readParam(body, 'token_type_hint'),
    });
  }
}
