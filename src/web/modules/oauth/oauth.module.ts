import { Module } from '@nestjs/common';
import { OAUTH_DI } from '../../../application/oauth/di-tokens.js';
import type { OAuthConfig } from '../../../application/oauth/oauth.config.js';
import { AuthenticateClientUseCase } from '../../../application/oauth/use-cases/authenticate-client.usecase.js';
import { AuthorizeUseCase } from '../../../application/oauth/use-cases/authorize.usecase.js';
import { IntrospectTokenUseCase } from '../../../application/oauth/use-cases/introspect-token.usecase.js';
import { IssueTokenUseCase } from '../../../application/oauth/use-cases/issue-token.usecase.js';
import { ResolveLoginClientUseCase } from '../../../application/oauth/use-cases/resolve-login-client.usecase.js';
import { RevokeTokenUseCase } from '../../../application/oauth/use-cases/revoke-token.usecase.js';
import { SHARED_DI } from '../../../application/shared/di-tokens.js';
import { AuthenticateUserUseCase } from '../../../application/user/authenticate-user.usecase.js';
import { USER_DI } from '../../../application/user/di-tokens.js';
import { RegisterUserUseCase } from '../../../application/user/register-user.usecase.js';
import ApplicationEnv from '../../../config/env.js';
import { TypeormAuthorizationCodeRepository } from '../../../infra/database/typeorm/gatekepper/repositories/typeorm-authorization-code.repository.js';
import { TypeormOAuthClientRepository } from '../../../infra/database/typeorm/gatekepper/repositories/typeorm-oauth-client.repository.js';
import { TypeormRefreshTokenRepository } from '../../../infra/database/typeorm/gatekepper/repositories/typeorm-refresh-token.repository.js';
import { TypeormRevokedAccessTokenRepository } from '../../../infra/database/typeorm/gatekepper/repositories/typeorm-revoked-access-token.repository.js';
import { TypeormRoleRepository } from '../../../infra/database/typeorm/gatekepper/repositories/typeorm-role.repository.js';
import { TypeormUserRepository } from '../../../infra/database/typeorm/gatekepper/repositories/typeorm-user.repository.js';
import { TypeormUnitOfWork } from '../../../infra/database/typeorm/gatekepper/unit-of-work.js';
import { RsaTokenSigner, readPrivateKeyFile } from '../../../infra/oauth/crypto/rsa-token-signer.js';
import { ScryptPasswordHasher } from '../../../infra/oauth/crypto/scrypt-password-hasher.js';
import { Sha256ClientSecretHasher } from '../../../infra/oauth/crypto/sha256-client-secret-hasher.js';
import { NodeOAuth2ServerAdapter } from '../../../infra/oauth/node-oauth2-server.adapter.js';
import { OAuth2Model } from '../../../infra/oauth/oauth2-model.js';
import { OAuth2ServerProvider } from '../../../infra/oauth/oauth2-server.provider.js';
import {
  AuthorizeController,
  AuthPageController,
  IntrospectController,
  RevokeController,
  TokenController,
} from './controllers/index.js';

const config: OAuthConfig = {
  issuer: ApplicationEnv.OAuthIssuer,
  accessTokenTtl: ApplicationEnv.OAuthAccessTokenTtl,
  refreshTokenTtl: ApplicationEnv.OAuthRefreshTokenTtl,
  authorizationCodeTtl: ApplicationEnv.OAuthAuthorizationCodeTtl,
};

@Module({
  controllers: [AuthorizeController, AuthPageController, TokenController, IntrospectController, RevokeController],
  providers: [
    { provide: OAUTH_DI.Config, useValue: config },
    {
      provide: OAUTH_DI.TokenSigner,
      useFactory: () =>
        new RsaTokenSigner({
          issuer: config.issuer,
          privateKeyPem: readPrivateKeyFile(ApplicationEnv.OAuthPrivateKeyFile),
          allowEphemeralKey: ApplicationEnv.AppEnv !== 'production',
        }),
    },
    { provide: SHARED_DI.PasswordHasher, useClass: ScryptPasswordHasher },
    { provide: OAUTH_DI.ClientSecretHasher, useClass: Sha256ClientSecretHasher },
    { provide: OAUTH_DI.ClientRepository, useClass: TypeormOAuthClientRepository },
    { provide: OAUTH_DI.AuthorizationCodeRepository, useClass: TypeormAuthorizationCodeRepository },
    { provide: OAUTH_DI.RefreshTokenRepository, useClass: TypeormRefreshTokenRepository },
    { provide: OAUTH_DI.RevokedAccessTokenRepository, useClass: TypeormRevokedAccessTokenRepository },
    { provide: USER_DI.UserRepository, useClass: TypeormUserRepository },
    { provide: OAUTH_DI.RoleRepository, useClass: TypeormRoleRepository },
    { provide: SHARED_DI.UnitOfWork, useClass: TypeormUnitOfWork },
    OAuth2Model,
    OAuth2ServerProvider,
    { provide: OAUTH_DI.AuthorizationServer, useClass: NodeOAuth2ServerAdapter },
    AuthenticateClientUseCase,
    AuthorizeUseCase,
    IssueTokenUseCase,
    AuthenticateUserUseCase,
    IntrospectTokenUseCase,
    RevokeTokenUseCase,
    ResolveLoginClientUseCase,
    RegisterUserUseCase,
  ],
})
export class OAuthModule {}
