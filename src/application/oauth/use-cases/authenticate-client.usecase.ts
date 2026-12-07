import { Inject, Injectable } from '@nestjs/common';
import type { OAuthClient } from '../../../domain/oauth/entities/oauth-client.entity.js';
import { OAuthError } from '../../../domain/oauth/errors/oauth.error.js';
import type { OAuthClientRepository } from '../../../domain/oauth/repositories/oauth-client.repository.js';
import { OAUTH_DI } from '../di-tokens.js';
import type { ClientSecretHasher } from '../ports/client-secret-hasher.js';

export type ClientAuthenticationInput = {
  authorization?: string;
  clientId?: string;
  clientSecret?: string;
};

type Credentials = { clientId: string; clientSecret?: string };

/**
 * Authenticates the calling client with `client_secret_basic` or
 * `client_secret_post` (RFC 6749 section 2.3.1). Public clients identify
 * themselves with `client_id` only. Used by /introspect and /revoke; /token
 * relies on the oauth2-server library for the same job.
 */
@Injectable()
export class AuthenticateClientUseCase {
  constructor(
    @Inject(OAUTH_DI.ClientRepository) private readonly clients: OAuthClientRepository,
    @Inject(OAUTH_DI.ClientSecretHasher) private readonly hasher: ClientSecretHasher,
  ) {}

  async execute(input: ClientAuthenticationInput): Promise<OAuthClient> {
    const { clientId, clientSecret } = this.readCredentials(input);

    const client = await this.clients.findByClientId(clientId);
    if (!client) throw OAuthError.invalidClient();

    if (client.isConfidential) {
      const valid =
        clientSecret !== undefined && (await this.hasher.verify(clientSecret, client.clientSecretHash as string));
      if (!valid) throw OAuthError.invalidClient();
    } else if (clientSecret !== undefined) {
      throw OAuthError.invalidClient('Public clients must not send a client secret.');
    }

    return client;
  }

  private readCredentials(input: ClientAuthenticationInput): Credentials {
    const basic = parseBasicAuthorization(input.authorization);
    const { clientId: bodyClientId, clientSecret: bodySecret } = input;

    if (basic) {
      if (bodySecret !== undefined) {
        throw OAuthError.invalidRequest('Use only one client authentication method.');
      }
      if (bodyClientId !== undefined && bodyClientId !== basic.clientId) {
        throw OAuthError.invalidRequest('client_id does not match the Authorization header.');
      }
      return basic;
    }

    if (bodyClientId === undefined) throw OAuthError.invalidClient();
    return { clientId: bodyClientId, clientSecret: bodySecret };
  }
}

const parseBasicAuthorization = (header: string | undefined): Credentials | null => {
  if (!header) return null;
  const [scheme, value] = header.split(' ');
  if (scheme?.toLowerCase() !== 'basic' || !value) return null;

  const decoded = Buffer.from(value, 'base64').toString('utf8');
  const separator = decoded.indexOf(':');
  if (separator === -1) throw OAuthError.invalidClient();

  try {
    // Both parts are form-urlencoded before being base64-encoded (RFC 6749 2.3.1).
    const clientId = decodeURIComponent(decoded.slice(0, separator).replace(/\+/g, ' '));
    const clientSecret = decodeURIComponent(decoded.slice(separator + 1).replace(/\+/g, ' '));
    if (!clientId) throw OAuthError.invalidClient();
    return { clientId, clientSecret };
  } catch {
    throw OAuthError.invalidClient();
  }
};
