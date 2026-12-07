const toSeconds = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

export default class ApplicationEnv {
  public static readonly PostgreUrl = String(process.env.POSTGRES_URL);

  public static readonly AppEnv = String(process.env.APP_ENV);

  public static readonly Port = Number(process.env.PORT ?? 3000);

  /** Public base URL of this server; goes in the `iss` claim of every token. */
  public static readonly OAuthIssuer = (process.env.OAUTH_ISSUER ?? `http://localhost:${ApplicationEnv.Port}`).replace(
    /\/$/,
    '',
  );

  /** Path to the RSA private key (PEM) that signs access tokens; relative paths start at the working directory. */
  public static readonly OAuthPrivateKeyFile = process.env.OAUTH_PRIVATE_KEY_FILE || undefined;

  public static readonly OAuthAccessTokenTtl = toSeconds(process.env.OAUTH_ACCESS_TOKEN_TTL, 15 * 60);

  public static readonly OAuthRefreshTokenTtl = toSeconds(process.env.OAUTH_REFRESH_TOKEN_TTL, 30 * 24 * 60 * 60);

  public static readonly OAuthAuthorizationCodeTtl = toSeconds(process.env.OAUTH_AUTHORIZATION_CODE_TTL, 6000000);
}
