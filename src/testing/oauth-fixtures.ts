import { createHash, generateKeyPairSync } from 'node:crypto';
import type { OAuthConfig } from '../application/oauth/oauth.config.js';
import { AuthenticateClientUseCase } from '../application/oauth/use-cases/authenticate-client.usecase.js';
import { AuthorizeUseCase } from '../application/oauth/use-cases/authorize.usecase.js';
import { IntrospectTokenUseCase } from '../application/oauth/use-cases/introspect-token.usecase.js';
import { IssueTokenUseCase } from '../application/oauth/use-cases/issue-token.usecase.js';
import { RevokeTokenUseCase } from '../application/oauth/use-cases/revoke-token.usecase.js';
import type { PasswordHasher } from '../application/shared/ports/password-hasher.js';
import { AuthenticateUserUseCase } from '../application/user/authenticate-user.usecase.js';
import type { AuthorizationCode } from '../domain/oauth/entities/authorization-code.entity.js';
import { OAuthClient } from '../domain/oauth/entities/oauth-client.entity.js';
import { RefreshToken, type RefreshTokenProps } from '../domain/oauth/entities/refresh-token.entity.js';
import type { GrantType } from '../domain/oauth/enums/grant-type.js';
import { OAuthError } from '../domain/oauth/errors/oauth.error.js';
import type {
  AuthorizationCodeRepository,
  IssuedTokens,
} from '../domain/oauth/repositories/authorization-code.repository.js';
import type { OAuthClientRepository } from '../domain/oauth/repositories/oauth-client.repository.js';
import type { RefreshTokenRepository } from '../domain/oauth/repositories/refresh-token.repository.js';
import type { RevokedAccessTokenRepository } from '../domain/oauth/repositories/revoked-access-token.repository.js';
import type { RoleRepository } from '../domain/oauth/repositories/role.repository.js';
import { ConflictError } from '../domain/shared/errors/conflict.error.js';
import type { UnitOfWork } from '../domain/shared/interfaces/unit-of-work.js';
import { User } from '../domain/user/entities/user.entity.js';
import { UserErrorCode } from '../domain/user/errors/user.error-codes.js';
import type { UserRepository } from '../domain/user/repositories/user.repository.js';
import { Email } from '../domain/user/value-objects/email.vo.js';
import { RsaTokenSigner } from '../infra/oauth/crypto/rsa-token-signer.js';
import { NodeOAuth2ServerAdapter } from '../infra/oauth/node-oauth2-server.adapter.js';
import { OAuth2Model } from '../infra/oauth/oauth2-model.js';
import { createOAuth2Server } from '../infra/oauth/oauth2-server.provider.js';

// ------------------------------------------------------ in-memory repositories

export class InMemoryClientRepository implements OAuthClientRepository {
  readonly clients = new Map<string, OAuthClient>();
  async findByClientId(clientId: string) {
    return this.clients.get(clientId) ?? null;
  }
  async save(client: OAuthClient) {
    this.clients.set(client.clientId, client);
  }
  async updateBranding(client: OAuthClient) {
    if (this.clients.has(client.clientId)) this.clients.set(client.clientId, client);
  }
}

export class InMemoryAuthorizationCodeRepository implements AuthorizationCodeRepository {
  readonly codes = new Map<
    string,
    { code: AuthorizationCode; used: boolean; reused: boolean; issued: IssuedTokens | null }
  >();
  async save(code: AuthorizationCode) {
    this.codes.set(code.codeHash, { code, used: false, reused: false, issued: null });
  }
  async findActive(codeHash: string) {
    const entry = this.codes.get(codeHash);
    return entry && !entry.used ? entry.code : null;
  }
  async markUsed(codeHash: string) {
    const entry = this.codes.get(codeHash);
    if (!entry || entry.used) return false;
    entry.used = true;
    return true;
  }
  async recordIssuedTokens(codeHash: string, issued: IssuedTokens) {
    const entry = this.codes.get(codeHash);
    if (!entry || entry.reused) return false;
    entry.issued = issued;
    return true;
  }
  async flagReuse(codeHash: string) {
    const entry = this.codes.get(codeHash);
    if (!entry?.used) return null;
    entry.reused = true;
    return entry.issued;
  }
}

export class InMemoryRefreshTokenRepository implements RefreshTokenRepository {
  readonly tokens: RefreshTokenProps[] = [];
  async save(token: RefreshToken) {
    this.tokens.push({
      id: token.id,
      tokenHash: token.tokenHash,
      familyId: token.familyId,
      clientId: token.clientId,
      userId: token.userId,
      scope: [...token.scope],
      expiresAt: token.expiresAt,
      revokedAt: token.revokedAt,
      createdAt: token.createdAt,
    });
  }
  async findByHash(tokenHash: string) {
    const row = this.tokens.find((t) => t.tokenHash === tokenHash);
    return row ? RefreshToken.restore(row) : null;
  }
  async revokeIfActive(id: string) {
    const token = this.tokens.find((t) => t.id === id);
    if (!token || token.revokedAt) return false;
    token.revokedAt = new Date();
    return true;
  }
  async revokeFamily(familyId: string) {
    this.revokedFamilies.add(familyId);
    for (const token of this.tokens) {
      if (token.familyId === familyId && !token.revokedAt) token.revokedAt = new Date();
    }
  }
  async isFamilyRevoked(familyId: string) {
    const family = this.tokens.filter((t) => t.familyId === familyId);
    return family.length > 0 && family.every((t) => t.revokedAt);
  }
  /** Family revocations survive the rollback, as the repository contract says. */
  private readonly revokedFamilies = new Set<string>();
  snapshot() {
    const copy = this.tokens.map((token) => ({ ...token }));
    this.revokedFamilies.clear();
    return async () => {
      this.tokens.splice(0, this.tokens.length, ...copy);
      for (const familyId of this.revokedFamilies) await this.revokeFamily(familyId);
    };
  }
}

/**
 * Restores the refresh tokens when the work throws, like a database rollback.
 * Codes need no snapshot: `markUsed` commits on its own and `save` runs in /authorize.
 */
export class InMemoryUnitOfWork implements UnitOfWork {
  constructor(private readonly refreshTokens: InMemoryRefreshTokenRepository) {}

  async execute<T>(work: () => Promise<T>): Promise<T> {
    const restore = this.refreshTokens.snapshot();
    try {
      return await work();
    } catch (error) {
      await restore();
      throw error;
    }
  }
}

export class InMemoryRevokedAccessTokenRepository implements RevokedAccessTokenRepository {
  readonly revoked = new Map<string, Date>();
  async add(jti: string, expiresAt: Date) {
    this.revoked.set(jti, expiresAt);
  }
  async isRevoked(jti: string) {
    return this.revoked.has(jti);
  }
}

export class InMemoryUserRepository implements UserRepository {
  readonly users = new Map<number, User>();
  async findById(userId: number) {
    const user = this.users.get(userId);
    return user && !user.isDeleted ? user : null;
  }
  async findByEmail(email: Email) {
    return [...this.users.values()].find((u) => u.email.equals(email) && !u.isDeleted) ?? null;
  }
  async add(user: User) {
    if ([...this.users.values()].some((u) => u.email.equals(user.email))) {
      throw new ConflictError('E-mail already registered.', UserErrorCode.EMAIL_ALREADY_REGISTERED);
    }
    const saved = User.restore({
      id: this.users.size + 1,
      name: user.name,
      email: user.email,
      password: user.password,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      deletedAt: user.deletedAt,
    });
    this.users.set(saved.id as number, saved);
    return saved;
  }
}

export class InMemoryRoleRepository implements RoleRepository {
  private readonly grants: { userId: number; clientId: string; role: string }[] = [];
  grant(userId: number, clientId: string, role: string) {
    this.grants.push({ userId, clientId, role });
  }
  revokeAll(userId: number) {
    this.grants.splice(0, this.grants.length, ...this.grants.filter((g) => g.userId !== userId));
  }
  async findNamesByUserAndClient(userId: number, clientId: string) {
    return this.grants
      .filter((g) => g.userId === userId && g.clientId === clientId)
      .map((g) => g.role)
      .sort();
  }
}

/** Fast, deterministic stand-in for scrypt. */
export class FakePasswordHasher implements PasswordHasher {
  async hash(plain: string) {
    return `fake:${plain}`;
  }
  async verify(plain: string, hash: string) {
    return hash === `fake:${plain}`;
  }
}

// --------------------------------------------------------------------- PKCE

export const pkcePair = (verifier = `${'a'.repeat(43)}verifier-for-tests`) => ({
  verifier,
  challenge: createHash('sha256').update(verifier).digest('base64url'),
});

// ------------------------------------------------------------------ context

export const SPA_REDIRECT = 'http://localhost:5173/callback';

/** The seeded user's credentials. */
/** Sent by `ctx.authorize` unless the params bring their own. */
export const STATE = 'state-from-the-client';

export const ADA = { email: 'ada@example.com', password: 'correct-password' };

/** One RSA key per test worker: generating 2048-bit keys per test is slow. */
let cachedPem: string | undefined;
const testPrivateKeyPem = () => {
  cachedPem ??= generateKeyPairSync('rsa', { modulusLength: 2048 })
    .privateKey.export({ type: 'pkcs8', format: 'pem' })
    .toString();
  return cachedPem;
};

export const createOAuthTestContext = async () => {
  const config: OAuthConfig = {
    issuer: 'http://gatekeeper.test',
    accessTokenTtl: 900,
    refreshTokenTtl: 3600,
    authorizationCodeTtl: 60,
  };

  const clients = new InMemoryClientRepository();
  const codes = new InMemoryAuthorizationCodeRepository();
  const refreshTokens = new InMemoryRefreshTokenRepository();
  const revokedAccessTokens = new InMemoryRevokedAccessTokenRepository();
  const users = new InMemoryUserRepository();
  const roles = new InMemoryRoleRepository();
  const hasher = new FakePasswordHasher();
  const signer = new RsaTokenSigner({ issuer: config.issuer, privateKeyPem: testPrivateKeyPem() });

  const addClient = async (clientId: string, opts: { secret?: string; grants: GrantType[]; scopes: string[] }) =>
    clients.save(
      OAuthClient.restore({
        id: clientId,
        clientId,
        clientSecretHash: opts.secret ? await hasher.hash(opts.secret) : null,
        name: clientId,
        redirectUris: opts.grants.includes('authorization_code') ? [SPA_REDIRECT] : [],
        grantTypes: opts.grants,
        scopes: opts.scopes,
        createdAt: new Date(),
      }),
    );

  await addClient('service', {
    secret: 'service-secret',
    grants: ['client_credentials'],
    scopes: ['orders:read', 'orders:write'],
  });
  await addClient('spa', { grants: ['authorization_code', 'refresh_token'], scopes: ['read', 'write'] });
  await addClient('web', { secret: 'web-secret', grants: ['authorization_code', 'refresh_token'], scopes: ['read'] });
  await addClient('no-refresh', { grants: ['authorization_code'], scopes: ['read'] });

  const user = User.restore({
    id: 1,
    name: 'Ada',
    password: await hasher.hash(ADA.password),
    email: Email.restore(ADA.email),
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  });
  users.users.set(1, user);

  const model = new OAuth2Model(
    clients,
    codes,
    refreshTokens,
    revokedAccessTokens,
    users,
    roles,
    signer,
    hasher,
    config,
  );
  const server = new NodeOAuth2ServerAdapter(createOAuth2Server(model, config));
  const unitOfWork = new InMemoryUnitOfWork(refreshTokens);

  const authorizeUseCase = new AuthorizeUseCase(new AuthenticateUserUseCase(users, hasher), server, config);
  const issueToken = new IssueTokenUseCase(server, unitOfWork);

  const authenticateClient = new AuthenticateClientUseCase(clients, hasher);
  const introspect = new IntrospectTokenUseCase(
    authenticateClient,
    signer,
    refreshTokens,
    revokedAccessTokens,
    users,
    config,
  );
  const revoke = new RevokeTokenUseCase(authenticateClient, signer, refreshTokens, revokedAccessTokens);

  const basic = (id: string, secret: string) => `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`;

  /** Runs the /token use case and returns status and body, as the HTTP layer would. */
  const token = async (params: Record<string, string>, authorization?: string) => {
    const headers: Record<string, string> = {
      'content-type': 'application/x-www-form-urlencoded',
      'content-length': '1',
    };
    if (authorization) headers.authorization = authorization;
    try {
      const { body } = await issueToken.execute({ headers, params });
      return { status: 200, body: body as Record<string, any> };
    } catch (error) {
      if (!(error instanceof OAuthError)) throw error;
      return { status: error.getStatusCode(), body: error.toResponseBody() as Record<string, any> };
    }
  };

  /** Runs the /authorize use case as Ada and returns the redirect, or the error and its redirect. */
  const authorize = async (params: Record<string, string>) => {
    const request = { headers: {}, params: { state: STATE, ...params } };
    try {
      const { redirectTo } = await authorizeUseCase.execute({ ...ADA, request });
      return { error: undefined, location: new URL(redirectTo) };
    } catch (error) {
      if (!(error instanceof OAuthError)) throw error;
      return { error, location: error.redirectTo ? new URL(error.redirectTo) : undefined };
    }
  };

  /** Runs /authorize and /token for the public SPA client. */
  const authorizationCodeFlow = async (clientId = 'spa', scope?: string) => {
    const { verifier, challenge } = pkcePair();
    const { location } = await authorize({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: SPA_REDIRECT,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      ...(scope ? { scope } : {}),
    });
    const code = location?.searchParams.get('code') as string;
    return token({
      grant_type: 'authorization_code',
      client_id: clientId,
      code,
      redirect_uri: SPA_REDIRECT,
      code_verifier: verifier,
    });
  };

  return {
    config,
    clients,
    codes,
    refreshTokens,
    revokedAccessTokens,
    users,
    roles,
    signer,
    model,
    server,
    authorizeUseCase,
    issueToken,
    introspect,
    revoke,
    basic,
    token,
    authorize,
    authorizationCodeFlow,
  };
};

export type OAuthTestContext = Awaited<ReturnType<typeof createOAuthTestContext>>;
