import { Inject, Injectable } from '@nestjs/common';
import type { OAuthClient } from '../../../domain/oauth/entities/oauth-client.entity.js';
import { GrantType } from '../../../domain/oauth/enums/grant-type.js';
import { OAuthError } from '../../../domain/oauth/errors/oauth.error.js';
import type { OAuthClientRepository } from '../../../domain/oauth/repositories/oauth-client.repository.js';
import { OAUTH_DI } from '../di-tokens.js';

@Injectable()
export class ResolveLoginClientUseCase {
  constructor(@Inject(OAUTH_DI.ClientRepository) private readonly clients: OAuthClientRepository) {}

  async execute(clientId: string, redirectUri: string): Promise<OAuthClient> {
    const client = await this.clients.findByClientId(clientId);
    if (!client?.allowsGrant(GrantType.AUTHORIZATION_CODE)) {
      throw new OAuthError('invalid_client', 'Unknown client.', 400);
    }
    if (!client.allowsRedirectUri(redirectUri)) {
      throw OAuthError.invalidRequest('redirect_uri is not registered for this client.');
    }
    return client;
  }
}
