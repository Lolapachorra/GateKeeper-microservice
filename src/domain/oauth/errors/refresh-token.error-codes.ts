import { ErrorCode } from '../../shared/errors/error-code.js';

const code = (name: string) => ErrorCode.create('refresh_token', name);

export const RefreshTokenErrorCode = {
  INVALID_TOKEN_HASH: code('invalid_token_hash'),
  ALREADY_EXPIRED: code('already_expired'),
} as const;
