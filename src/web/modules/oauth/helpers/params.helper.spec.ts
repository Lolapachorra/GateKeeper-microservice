import { OAuthError } from '../../../../domain/oauth/errors/oauth.error.js';
import { readParams } from './params.helper.js';

describe('readParams', () => {
  it('keeps single string values and drops empty ones', () => {
    expect(readParams({ grant_type: 'refresh_token', scope: '', code: undefined })).toEqual({
      grant_type: 'refresh_token',
    });
  });

  it('treats a missing body as no parameters', () => {
    expect(readParams(undefined)).toEqual({});
  });

  it.each([
    ['a repeated parameter', { refresh_token: ['a', 'b'] }],
    ['a nested parameter', { code: { a: '1' } }],
  ])('rejects %s as invalid_request', (_, params) => {
    const error = (() => {
      try {
        readParams(params);
      } catch (e) {
        return e;
      }
    })();
    expect(error).toBeInstanceOf(OAuthError);
    expect((error as OAuthError).code).toBe('invalid_request');
  });
});
