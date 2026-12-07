import { Inject, Injectable } from '@nestjs/common';
import { OAuthError } from '../../../domain/oauth/errors/oauth.error.js';
import type { RefreshTokenRepository } from '../../../domain/oauth/repositories/refresh-token.repository.js';
import type { RevokedAccessTokenRepository } from '../../../domain/oauth/repositories/revoked-access-token.repository.js';
import { OAUTH_DI } from '../di-tokens.js';
import { sha256 } from '../oauth-crypto.js';
import type { TokenSigner } from '../ports/token-signer.js';
import { AuthenticateClientUseCase, type ClientAuthenticationInput } from './authenticate-client.usecase.js';

/**
 * Token revocation (RFC 7009). A client may only revoke its own tokens.
 * Revoking a refresh token revokes its whole rotation family, and with it every
 * access token carrying that family as `sid`. Revoking an access token adds
 * its `jti` to a deny-list; the refresh token stays valid. Both are enforced
 * by /introspect: services validating JWTs locally keep accepting a revoked
 * access token until it expires.
 * Unknown or foreign tokens are ignored: the response is always 200.
 */
export type RevokeTokenInput = ClientAuthenticationInput & { token?: string };

@Injectable()
export class RevokeTokenUseCase {
  constructor(
    private readonly authenticateClient: AuthenticateClientUseCase,
    @Inject(OAUTH_DI.TokenSigner) private readonly signer: TokenSigner,
    @Inject(OAUTH_DI.RefreshTokenRepository) private readonly refreshTokens: RefreshTokenRepository,
    @Inject(OAUTH_DI.RevokedAccessTokenRepository) private readonly revoked: RevokedAccessTokenRepository,
  ) {}

  async execute(input: RevokeTokenInput): Promise<void> {
    const client = await this.authenticateClient.execute(input);

    const { token } = input;
    if (!token) throw OAuthError.invalidRequest('Missing parameter "token".');

    const refreshToken = await this.refreshTokens.findByHash(sha256(token));
    if (refreshToken) {
      if (refreshToken.belongsTo(client.clientId)) {
        await this.refreshTokens.revokeFamily(refreshToken.familyId);
      }
      return;
    }

    const claims = this.signer.verify(token);
    if (claims?.belongsTo(client.clientId)) {
      await this.revoked.add(claims.jti, claims.expiresAt);
    }
  }
}
