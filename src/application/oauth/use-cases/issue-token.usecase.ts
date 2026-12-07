import { Inject, Injectable } from '@nestjs/common';
import type { UnitOfWork } from '../../../domain/shared/interfaces/unit-of-work.js';
import { SHARED_DI } from '../../shared/di-tokens.js';
import { OAUTH_DI } from '../di-tokens.js';
import type { AuthorizationServer, OAuthRequest, TokenResponse } from '../ports/authorization-server.js';

/**
 * Token endpoint (authorization_code, refresh_token, client_credentials).
 * Runs in one unit of work so a refresh token rotation is all or nothing.
 */
@Injectable()
export class IssueTokenUseCase {
  constructor(
    @Inject(OAUTH_DI.AuthorizationServer) private readonly server: AuthorizationServer,
    @Inject(SHARED_DI.UnitOfWork) private readonly unitOfWork: UnitOfWork,
  ) {}

  execute(request: OAuthRequest): Promise<TokenResponse> {
    return this.unitOfWork.execute(() => this.server.token(request));
  }
}
