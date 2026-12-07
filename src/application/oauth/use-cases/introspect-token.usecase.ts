import { Inject, Injectable } from '@nestjs/common';
import type { OAuthClient } from '../../../domain/oauth/entities/oauth-client.entity.js';
import { OAuthError } from '../../../domain/oauth/errors/oauth.error.js';
import { ScopeHelper } from '../../../domain/oauth/helpers/scope.helper.js';
import type { RefreshTokenRepository } from '../../../domain/oauth/repositories/refresh-token.repository.js';
import type { RevokedAccessTokenRepository } from '../../../domain/oauth/repositories/revoked-access-token.repository.js';
import type { AccessTokenPayload } from '../../../domain/oauth/value-objects/access-token-claims.vo.js';
import type { UserRepository } from '../../../domain/user/repositories/user.repository.js';
import { USER_DI } from '../../user/di-tokens.js';
import { OAUTH_DI } from '../di-tokens.js';
import type { OAuthConfig } from '../oauth.config.js';
import { sha256 } from '../oauth-crypto.js';
import type { TokenSigner } from '../ports/token-signer.js';
import { AuthenticateClientUseCase, type ClientAuthenticationInput } from './authenticate-client.usecase.js';

export type IntrospectionResponse =
  | { active: false }
  | (Partial<AccessTokenPayload> & {
      active: true;
      token_type: 'Bearer' | 'refresh_token';
      client_id: string;
      sub: string;
      scope: string;
      exp: number;
    });

export type IntrospectTokenInput = ClientAuthenticationInput & {
  token?: string;
  tokenTypeHint?: string;
};

const INACTIVE: IntrospectionResponse = { active: false };

/**
 * Token introspection (RFC 7662): lets resource servers ask whether a token is
 * still valid, including tokens revoked before they expire and tokens of
 * deleted users. Only confidential clients (the resource servers) may call it.
 */
@Injectable()
export class IntrospectTokenUseCase {
  constructor(
    private readonly authenticateClient: AuthenticateClientUseCase,
    @Inject(OAUTH_DI.TokenSigner) private readonly signer: TokenSigner,
    @Inject(OAUTH_DI.RefreshTokenRepository) private readonly refreshTokens: RefreshTokenRepository,
    @Inject(OAUTH_DI.RevokedAccessTokenRepository) private readonly revoked: RevokedAccessTokenRepository,
    @Inject(USER_DI.UserRepository) private readonly users: UserRepository,
    @Inject(OAUTH_DI.Config) private readonly config: OAuthConfig,
  ) {}

  async execute(input: IntrospectTokenInput): Promise<IntrospectionResponse> {
    const client = await this.authenticateClient.execute(input);
    if (!client.isConfidential) {
      throw OAuthError.invalidClient('Only confidential clients may introspect tokens.');
    }

    const { token } = input;
    if (!token) throw OAuthError.invalidRequest('Missing parameter "token".');

    const lookups =
      input.tokenTypeHint === 'refresh_token'
        ? [this.introspectRefreshToken, this.introspectAccessToken]
        : [this.introspectAccessToken, this.introspectRefreshToken];

    for (const lookup of lookups) {
      const result = await lookup.call(this, token, client);
      if (result) return result;
    }
    return INACTIVE;
  }

  private async introspectAccessToken(token: string): Promise<IntrospectionResponse | null> {
    const claims = this.signer.verify(token);
    if (!claims || (await this.revoked.isRevoked(claims.jti))) return null;
    if (claims.sessionId && (await this.refreshTokens.isFamilyRevoked(claims.sessionId))) return null;
    if (claims.subject !== claims.clientId) {
      const userId = Number(claims.subject);
      if (!Number.isSafeInteger(userId) || !(await this.isActiveUser(userId))) return null;
    }
    return { active: true, token_type: 'Bearer', ...claims.toJSON() };
  }

  private async introspectRefreshToken(token: string, client: OAuthClient): Promise<IntrospectionResponse | null> {
    const stored = await this.refreshTokens.findByHash(sha256(token));
    if (!stored?.belongsTo(client.clientId) || !stored.isActive() || !(await this.isActiveUser(stored.userId))) {
      return null;
    }
    return {
      active: true,
      token_type: 'refresh_token',
      iss: this.config.issuer,
      sub: String(stored.userId),
      client_id: stored.clientId,
      scope: ScopeHelper.formatScope([...stored.scope]),
      iat: Math.floor(stored.createdAt.getTime() / 1000),
      exp: Math.floor(stored.expiresAt.getTime() / 1000),
    };
  }

  private async isActiveUser(userId: number): Promise<boolean> {
    return (await this.users.findById(userId)) !== null;
  }
}
