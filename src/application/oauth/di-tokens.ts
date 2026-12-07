export const OAUTH_DI = {
  Config: Symbol('OAuthConfig'),
  TokenSigner: Symbol('TokenSigner'),
  ClientSecretHasher: Symbol('ClientSecretHasher'),
  ClientRepository: Symbol('OAuthClientRepository'),
  AuthorizationCodeRepository: Symbol('AuthorizationCodeRepository'),
  RefreshTokenRepository: Symbol('RefreshTokenRepository'),
  RevokedAccessTokenRepository: Symbol('RevokedAccessTokenRepository'),
  RoleRepository: Symbol('RoleRepository'),
  AuthorizationServer: Symbol('AuthorizationServer'),
} as const;
