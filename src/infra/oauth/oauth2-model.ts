import { Inject, Injectable } from '@nestjs/common';
import OAuth2Server from '@node-oauth/oauth2-server';
import { OAUTH_DI } from '../../application/oauth/di-tokens.js';
import type { OAuthConfig } from '../../application/oauth/oauth.config.js';
import { sha256 } from '../../application/oauth/oauth-crypto.js';
import type { ClientSecretHasher } from '../../application/oauth/ports/client-secret-hasher.js';
import type { TokenSigner } from '../../application/oauth/ports/token-signer.js';
import { USER_DI } from '../../application/user/di-tokens.js';
import { AuthorizationCode } from '../../domain/oauth/entities/authorization-code.entity.js';
import type { OAuthClient } from '../../domain/oauth/entities/oauth-client.entity.js';
import { RefreshToken } from '../../domain/oauth/entities/refresh-token.entity.js';
import { OAuthError } from '../../domain/oauth/errors/oauth.error.js';
import type { AuthorizationCodeRepository } from '../../domain/oauth/repositories/authorization-code.repository.js';
import type { OAuthClientRepository } from '../../domain/oauth/repositories/oauth-client.repository.js';
import type { RefreshTokenRepository } from '../../domain/oauth/repositories/refresh-token.repository.js';
import type { RevokedAccessTokenRepository } from '../../domain/oauth/repositories/revoked-access-token.repository.js';
import type { RoleRepository } from '../../domain/oauth/repositories/role.repository.js';
import { AccessTokenClaims } from '../../domain/oauth/value-objects/access-token-claims.vo.js';
import type { UserRepository } from '../../domain/user/repositories/user.repository.js';

type Client = OAuth2Server.Client;
type User = OAuth2Server.User;
type Token = OAuth2Server.Token;
type Falsey = OAuth2Server.Falsey;

export type OAuthUser =
  | {
      kind: 'user';
      id: number;
      family?: { familyId: string; expiresAt?: Date };
    }
  | { kind: 'client'; id: string };

const asOAuthUser = (user: User): OAuthUser => user as OAuthUser;

/** Client reference for codes/tokens; the library only compares `id`. */
const clientRef = (clientId: string): Client => ({ id: clientId, grants: [] });

/**
 * Adapter between @node-oauth/oauth2-server and our repositories.
 *
 * - Access tokens are RS256 JWTs and are not stored.
 * - Codes and refresh tokens are stored only as SHA-256 hashes.
 * - Refresh tokens rotate on every use. Presenting an already-rotated token
 *   is treated as theft and revokes the whole family.
 * - Presenting an already-used authorization code revokes the tokens it was
 *   exchanged for (RFC 6749 section 4.1.2).
 * - Codes and refresh tokens of deleted users are rejected.
 * - User access tokens carry their refresh family as `sid`: revoking the
 *   family revokes them too (RFC 7009 section 2.1).
 */
@Injectable()
export class OAuth2Model
  implements OAuth2Server.AuthorizationCodeModel, OAuth2Server.ClientCredentialsModel, OAuth2Server.RefreshTokenModel
{
  constructor(
    @Inject(OAUTH_DI.ClientRepository) private readonly clients: OAuthClientRepository,
    @Inject(OAUTH_DI.AuthorizationCodeRepository) private readonly codes: AuthorizationCodeRepository,
    @Inject(OAUTH_DI.RefreshTokenRepository) private readonly refreshTokens: RefreshTokenRepository,
    @Inject(OAUTH_DI.RevokedAccessTokenRepository) private readonly revokedAccessTokens: RevokedAccessTokenRepository,
    @Inject(USER_DI.UserRepository) private readonly users: UserRepository,
    @Inject(OAUTH_DI.RoleRepository) private readonly roles: RoleRepository,
    @Inject(OAUTH_DI.TokenSigner) private readonly signer: TokenSigner,
    @Inject(OAUTH_DI.ClientSecretHasher) private readonly hasher: ClientSecretHasher,
    @Inject(OAUTH_DI.Config) private readonly config: OAuthConfig,
  ) {}

  // ---------------------------------------------------------------- clients

  /**
   * The library calls this with `null` as the secret from /authorize (no
   * client authentication there) and with the secret, or `undefined`, from
   * /token. Because `requireClientAuthentication` is relaxed for public
   * clients, the confidential/public check has to happen here.
   */
  async getClient(clientId: string, clientSecret?: string | null): Promise<Client | Falsey> {
    const client = await this.clients.findByClientId(clientId);
    if (!client) return null;

    if (clientSecret !== null) {
      if (client.isConfidential) {
        if (!clientSecret || !(await this.hasher.verify(clientSecret, client.clientSecretHash as string))) return null;
      } else if (clientSecret) {
        return null;
      }
    }

    return {
      id: client.clientId,
      grants: [...client.grantTypes],
      redirectUris: [...client.redirectUris],
      accessTokenLifetime: this.config.accessTokenTtl,
      refreshTokenLifetime: this.config.refreshTokenTtl,
      entity: client,
    };
  }

  async getUserFromClient(client: Client): Promise<User | Falsey> {
    return { kind: 'client', id: client.id } satisfies OAuthUser;
  }

  async validateScope(_user: User, client: Client, scope?: string[]): Promise<string[] | Falsey> {
    const entity = client.entity as OAuthClient | undefined;
    if (!entity) return false;

    try {
      return entity.resolveScope(scope?.join(' '));
    } catch (error) {
      if (error instanceof OAuthError) return false;
      throw error;
    }
  }

  async generateAccessToken(client: Client, user: User, scope: string[]): Promise<string> {
    const owner = asOAuthUser(user);
    // Read on every issue, refresh included, so role changes apply on the next token.
    const roles = owner.kind === 'user' ? await this.roles.findNamesByUserAndClient(owner.id, client.id) : [];

    return this.signer.sign(
      AccessTokenClaims.issue({
        issuer: this.config.issuer,
        subject: String(owner.id),
        clientId: client.id,
        scope: scope ?? [],
        roles,
        sessionId: owner.kind === 'user' ? owner.family?.familyId : undefined,
        lifetimeSeconds: client.accessTokenLifetime ?? this.config.accessTokenTtl,
      }),
    );
  }

  /** Required by the library's types; our endpoints don't use it (resource servers call /oauth/introspect). */
  async getAccessToken(accessToken: string): Promise<Token | Falsey> {
    const claims = this.signer.verify(accessToken);
    if (!claims || (await this.revokedAccessTokens.isRevoked(claims.jti))) return null;
    if (claims.sessionId && (await this.refreshTokens.isFamilyRevoked(claims.sessionId))) return null;

    return {
      accessToken,
      accessTokenExpiresAt: claims.expiresAt,
      scope: [...claims.scopes],
      client: clientRef(claims.clientId),
      user: { id: claims.subject },
    };
  }

  async saveToken(token: Omit<Token, 'client' | 'user'>, client: Client, user: User): Promise<Token | Falsey> {
    // `Omit` over Token's index signature loses the named keys, hence the cast.
    const saved = { ...token, client, user } as Token;
    const refreshFamilyId = await this.saveRefreshToken(saved, client, user);

    const authorizationCode = token.authorizationCode as string | undefined;
    if (authorizationCode) await this.linkToCode(authorizationCode, saved.accessToken, refreshFamilyId);

    return saved;
  }

  /** Stores the refresh token, if any, and returns its family. */
  private async saveRefreshToken(saved: Token, client: Client, user: User): Promise<string | null> {
    if (!saved.refreshToken) return null;

    // The authorization_code grant always generates a refresh token; only
    // hand it out to clients registered for the refresh_token grant.
    const grants: string[] = Array.isArray(client.grants) ? client.grants : [client.grants];
    if (!grants.includes('refresh_token')) {
      delete saved.refreshToken;
      delete saved.refreshTokenExpiresAt;
      return null;
    }

    const owner = asOAuthUser(user);
    if (owner.kind !== 'user') throw new Error('Refresh tokens are only issued for users.');

    // A rotated token never outlives the family's original expiry.
    const family = owner.family;
    let expiresAt = saved.refreshTokenExpiresAt ?? new Date(Date.now() + this.config.refreshTokenTtl * 1000);
    if (family?.expiresAt && family.expiresAt < expiresAt) expiresAt = family.expiresAt;

    const refreshToken = RefreshToken.create({
      tokenHash: sha256(saved.refreshToken),
      familyId: family?.familyId,
      clientId: client.id,
      userId: owner.id,
      scope: saved.scope ?? [],
      expiresAt,
    });
    await this.refreshTokens.save(refreshToken);

    saved.refreshTokenExpiresAt = expiresAt;
    return refreshToken.familyId;
  }

  /**
   * Records what the code was exchanged for. If the code was presented again
   * meanwhile, its tokens must not be issued: abort, rolling the work back.
   */
  private async linkToCode(authorizationCode: string, accessToken: string, refreshFamilyId: string | null) {
    const claims = this.signer.verify(accessToken);
    if (!claims) throw new Error('Cannot read the access token just issued.');

    const linked = await this.codes.recordIssuedTokens(sha256(authorizationCode), {
      refreshFamilyId,
      accessTokenJti: claims.jti,
      accessTokenExpiresAt: claims.expiresAt,
    });
    if (!linked) throw new OAuth2Server.InvalidGrantError('Invalid grant: authorization code is invalid');
  }

  /** A used code was presented again: assume it leaked and revoke what it was exchanged for. */
  private async revokeTokensOfReusedCode(codeHash: string): Promise<void> {
    const issued = await this.codes.flagReuse(codeHash);
    if (!issued) return;

    if (issued.refreshFamilyId) await this.refreshTokens.revokeFamily(issued.refreshFamilyId);
    await this.revokedAccessTokens.add(issued.accessTokenJti, issued.accessTokenExpiresAt);
  }

  // ---------------------------------------------------- authorization codes

  async saveAuthorizationCode(
    code: Pick<
      OAuth2Server.AuthorizationCode,
      'authorizationCode' | 'expiresAt' | 'redirectUri' | 'scope' | 'codeChallenge' | 'codeChallengeMethod'
    >,
    client: Client,
    user: User,
  ): Promise<OAuth2Server.AuthorizationCode | Falsey> {
    const owner = asOAuthUser(user);
    if (owner.kind !== 'user') throw new Error('Authorization codes are only issued for users.');
    await this.codes.save(
      AuthorizationCode.create({
        codeHash: sha256(code.authorizationCode),
        clientId: client.id,
        userId: owner.id,
        redirectUri: code.redirectUri,
        scope: code.scope ?? [],
        codeChallenge: code.codeChallenge ?? '',
        codeChallengeMethod: code.codeChallengeMethod,
        expiresAt: code.expiresAt,
      }),
    );

    return { ...code, client, user };
  }

  async getAuthorizationCode(authorizationCode: string): Promise<OAuth2Server.AuthorizationCode | Falsey> {
    const codeHash = sha256(authorizationCode);
    const stored = await this.codes.findActive(codeHash);
    if (!stored) {
      await this.revokeTokensOfReusedCode(codeHash);
      return null;
    }

    if (!(await this.isActiveUser(stored.userId))) return null;

    return {
      authorizationCode,
      expiresAt: stored.expiresAt,
      redirectUri: stored.redirectUri,
      scope: [...stored.scope],
      codeChallenge: stored.codeChallenge,
      codeChallengeMethod: stored.codeChallengeMethod,
      client: clientRef(stored.clientId),
      user: { kind: 'user', id: stored.userId, family: { familyId: RefreshToken.newFamilyId() } } satisfies OAuthUser,
    };
  }

  async revokeAuthorizationCode(code: OAuth2Server.AuthorizationCode): Promise<boolean> {
    const codeHash = sha256(code.authorizationCode);
    const marked = await this.codes.markUsed(codeHash);
    // Another request redeemed this code concurrently: treat as reuse.
    if (!marked) await this.revokeTokensOfReusedCode(codeHash);
    return marked;
  }

  // --------------------------------------------------------- refresh tokens

  async getRefreshToken(refreshToken: string): Promise<OAuth2Server.RefreshToken | Falsey> {
    const stored = await this.refreshTokens.findByHash(sha256(refreshToken));
    if (!stored) return null;

    if (stored.isRevoked) {
      // Reuse of a rotated (or revoked) token: assume it leaked.
      await this.refreshTokens.revokeFamily(stored.familyId);
      return null;
    }

    if (!(await this.isActiveUser(stored.userId))) {
      await this.refreshTokens.revokeFamily(stored.familyId);
      return null;
    }

    return {
      refreshToken,
      refreshTokenExpiresAt: stored.expiresAt,
      scope: [...stored.scope],
      client: clientRef(stored.clientId),
      user: {
        kind: 'user',
        id: stored.userId,
        family: { familyId: stored.familyId, expiresAt: stored.expiresAt },
      } satisfies OAuthUser,
      tokenId: stored.id,
    };
  }

  async revokeToken(token: OAuth2Server.RefreshToken): Promise<boolean> {
    const revoked = await this.refreshTokens.revokeIfActive(token.tokenId as string);
    if (!revoked) {
      // Another request rotated this token concurrently: treat as reuse.
      const owner = asOAuthUser(token.user);
      if (owner.kind === 'user' && owner.family) {
        await this.refreshTokens.revokeFamily(owner.family.familyId);
      }
    }
    return revoked;
  }

  private async isActiveUser(userId: number): Promise<boolean> {
    return (await this.users.findById(userId)) !== null;
  }
}
