import type { Provider } from '@nestjs/common';
import OAuth2Server from '@node-oauth/oauth2-server';
import { OAUTH_DI } from '../../application/oauth/di-tokens.js';
import type { OAuthConfig } from '../../application/oauth/oauth.config.js';
import { OAuth2Model } from './oauth2-model.js';

export const OAUTH2_SERVER = Symbol('OAuth2Server');

export const createOAuth2Server = (model: OAuth2Model, config: OAuthConfig): OAuth2Server =>
  new OAuth2Server({
    model,
    accessTokenLifetime: config.accessTokenTtl,
    refreshTokenLifetime: config.refreshTokenTtl,
    authorizationCodeLifetime: config.authorizationCodeTtl,
    requirePKCE: true,
    allowEmptyState: false,
    alwaysIssueNewRefreshToken: true,
    requireClientAuthentication: { refresh_token: false },
  });

export const OAuth2ServerProvider: Provider = {
  provide: OAUTH2_SERVER,
  useFactory: createOAuth2Server,
  inject: [OAuth2Model, OAUTH_DI.Config],
};
