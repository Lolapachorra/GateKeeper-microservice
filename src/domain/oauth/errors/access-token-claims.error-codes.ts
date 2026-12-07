import { ErrorCode } from '../../shared/errors/error-code.js';

const code = (name: string) => ErrorCode.create('access_token_claims', name);

export const AccessTokenClaimsErrorCode = {
  INVALID_LIFETIME: code('invalid_lifetime'),
} as const;
