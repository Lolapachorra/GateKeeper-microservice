import { ErrorCode } from '../../shared/errors/error-code.js';

const code = (name: string) => ErrorCode.create('oauth_client', name);

export const OAuthClientErrorCode = {
  CLIENT_ID_REQUIRED: code('client_id_required'),
  CLIENT_ID_TOO_LONG: code('client_id_too_long'),
  CLIENT_ID_NUMERIC: code('client_id_numeric'),
  NAME_REQUIRED: code('name_required'),
  NAME_TOO_LONG: code('name_too_long'),
  INVALID_REDIRECT_URI: code('invalid_redirect_uri'),
  INVALID_COLOR: code('invalid_color'),
  INVALID_LOGO_URL: code('invalid_logo_url'),

  GRANT_TYPE_REQUIRED: code('grant_type_required'),
  REDIRECT_URI_REQUIRED: code('redirect_uri_required'),
  PUBLIC_CLIENT_CREDENTIALS: code('public_client_credentials'),
  REFRESH_TOKEN_WITHOUT_AUTHORIZATION_CODE: code('refresh_token_without_authorization_code'),
} as const;
