import { Logger } from '@nestjs/common';
import OAuth2Server from '@node-oauth/oauth2-server';
import { OAuthError, type OAuthErrorCode } from '../../domain/oauth/errors/oauth.error.js';

export const fromLibraryError = (
  error: unknown,
  response: OAuth2Server.Response,
  extra: Record<string, unknown> = {},
): unknown => {
  if (!(error instanceof OAuth2Server.OAuthError)) return error;

  if (error.code >= 500) {
    Logger.error(error.inner ?? error, 'OAuth2Server');
    return new OAuthError('server_error', 'Internal server error.', 500);
  }

  const headers: Record<string, string> = {};
  const wwwAuthenticate = response.get('www-authenticate') as string | undefined;
  if (wwwAuthenticate) headers['WWW-Authenticate'] = wwwAuthenticate;

  return new OAuthError(error.name as OAuthErrorCode, error.message, error.code, headers, extra);
};
