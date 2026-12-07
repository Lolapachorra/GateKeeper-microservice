import { OAuthError } from '../../../../domain/oauth/errors/oauth.error.js';

export type OAuthParams = Record<string, unknown>;

/**
 * Reads a single OAuth parameter. RFC 6749 forbids repeating a parameter, so
 * anything other than a single string (e.g. an array from `a=1&a=2`) is an
 * invalid request. Empty values count as absent.
 */
export const readParam = (params: OAuthParams | undefined, name: string): string | undefined => {
  const value = params?.[name];
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string') {
    throw OAuthError.invalidRequest(`Parameter "${name}" must be sent once.`);
  }
  return value;
};

/**
 * Checks every parameter with the same rule as `readParam`, for endpoints that
 * hand the whole body to the protocol engine (which assumes strings).
 */
export const readParams = (params: OAuthParams | undefined): Record<string, string> => {
  const result: Record<string, string> = {};
  for (const name of Object.keys(params ?? {})) {
    const value = readParam(params, name);
    if (value !== undefined) result[name] = value;
  }
  return result;
};
