export const GrantType = {
  AUTHORIZATION_CODE: 'authorization_code',
  CLIENT_CREDENTIALS: 'client_credentials',
  REFRESH_TOKEN: 'refresh_token',
} as const;

export type GrantType = (typeof GrantType)[keyof typeof GrantType];

export const SUPPORTED_GRANT_TYPES: readonly GrantType[] = Object.values(GrantType);

export const isSupportedGrantType = (value: unknown): value is GrantType =>
  SUPPORTED_GRANT_TYPES.includes(value as GrantType);
