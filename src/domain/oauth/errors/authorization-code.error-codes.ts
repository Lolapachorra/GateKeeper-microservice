import { ErrorCode } from '../../shared/errors/error-code.js';

const code = (name: string) => ErrorCode.create('authorization_code', name);

export const AuthorizationCodeErrorCode = {
  INVALID_CODE_HASH: code('invalid_code_hash'),
  INVALID_REDIRECT_URI: code('invalid_redirect_uri'),
  INVALID_CODE_CHALLENGE: code('invalid_code_challenge'),
  UNSUPPORTED_CODE_CHALLENGE_METHOD: code('unsupported_code_challenge_method'),
  ALREADY_EXPIRED: code('already_expired'),
} as const;
