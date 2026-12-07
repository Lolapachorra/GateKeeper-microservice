import { Body, Controller, HttpCode, Post, Req, Res, UseFilters } from '@nestjs/common';
import { ApiBasicAuth, ApiBody, ApiConsumes, ApiExtraModels, ApiTags, getSchemaPath } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { IssueTokenUseCase } from '../../../../application/oauth/use-cases/issue-token.usecase.js';
import { ApiOperationAndResponse } from '../../../swagger/decorators/api-operation.decorator.js';
import {
  AuthorizationCodeTokenRequestDto,
  ClientCredentialsTokenRequestDto,
  RefreshTokenRequestDto,
  TOKEN_REQUEST_DTOS,
  TokenResponseDto,
} from '../dto/index.js';
import { OAuthValidationFilter } from '../filters/oauth-validation.filter.js';
import { badRequest, FORM, invalidClient } from '../helpers/api-responses.helper.js';
import { type OAuthParams, readParams } from '../helpers/params.helper.js';

@ApiTags('OAuth')
@Controller('oauth')
@UseFilters(OAuthValidationFilter)
export class TokenController {
  constructor(private readonly issueToken: IssueTokenUseCase) {}

  @Post('token')
  @HttpCode(200)
  @ApiConsumes(FORM)
  @ApiExtraModels(...TOKEN_REQUEST_DTOS)
  @ApiBody({
    schema: {
      oneOf: TOKEN_REQUEST_DTOS.map((dto) => ({ $ref: getSchemaPath(dto) })),
      discriminator: {
        propertyName: 'grant_type',
        mapping: {
          authorization_code: getSchemaPath(AuthorizationCodeTokenRequestDto),
          refresh_token: getSchemaPath(RefreshTokenRequestDto),
          client_credentials: getSchemaPath(ClientCredentialsTokenRequestDto),
        },
      },
    },
    examples: {
      authorization_code: {
        summary: 'Authorization code (public client, PKCE)',
        value: {
          grant_type: 'authorization_code',
          client_id: 'dev-spa',
          code: '<code from /authorize>',
          redirect_uri: 'http://localhost:5173/callback',
          code_verifier: '<PKCE verifier>',
        },
      },
      refresh_token: {
        summary: 'Refresh token',
        value: { grant_type: 'refresh_token', client_id: 'dev-spa', refresh_token: '<refresh_token>' },
      },
      client_credentials: {
        summary: 'Client credentials (dev-service; send the secret via the Basic auth button)',
        value: { grant_type: 'client_credentials', scope: 'orders:read' },
      },
    },
  })
  @ApiBasicAuth('client')
  @ApiOperationAndResponse({
    summary: 'Issue tokens (authorization_code, refresh_token, client_credentials)',
    description: 'OK',
    type: TokenResponseDto,
    errorResponses: [badRequest, invalidClient],
  })
  async token(
    @Body() body: OAuthParams,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TokenResponseDto> {
    const result = await this.issueToken.execute({ headers: req.headers, params: readParams(body) });
    res.set(result.headers);
    return result.body as unknown as TokenResponseDto;
  }
}
