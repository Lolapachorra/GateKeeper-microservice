export type OAuthConfig = {
  /** Public base URL of the server, used as the `iss` of every token. */
  issuer: string;
  accessTokenTtl: number;
  refreshTokenTtl: number;
  authorizationCodeTtl: number;
};
