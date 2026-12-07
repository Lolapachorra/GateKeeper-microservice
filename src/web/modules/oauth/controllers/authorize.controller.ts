import { Body, Controller, Header, HttpCode, Post, Req, UseFilters } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AuthorizeUseCase } from '../../../../application/oauth/use-cases/authorize.usecase.js';
import { ApiOperationAndResponse } from '../../../swagger/decorators/api-operation.decorator.js';
import { AuthorizeRequestDto, AuthorizeResponseDto, OAuthErrorResponseDto } from '../dto/index.js';
import { OAuthValidationFilter } from '../filters/oauth-validation.filter.js';
import { badRequest } from '../helpers/api-responses.helper.js';

@ApiTags('OAuth')
@Controller('oauth')
@UseFilters(OAuthValidationFilter)
export class AuthorizeController {
  constructor(private readonly authorizeUseCase: AuthorizeUseCase) {}

  @Post('authorize')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperationAndResponse({
    summary: 'Authenticate the user and issue an authorization code (PKCE)',
    description: 'OK',
    type: AuthorizeResponseDto,
    errorResponses: [
      badRequest,
      { status: 401, description: 'Invalid e-mail/password or client', type: OAuthErrorResponseDto },
    ],
  })
  async authorize(@Body() body: AuthorizeRequestDto, @Req() req: Request): Promise<AuthorizeResponseDto> {
    const { email, password, ...params } = body;
    const { redirectTo } = await this.authorizeUseCase.execute({
      email,
      password,
      request: { headers: req.headers, params },
    });
    return { redirect_to: redirectTo };
  }
}
