import { GrantType, isSupportedGrantType, SUPPORTED_GRANT_TYPES } from './grant-type.js';

describe('GrantType', () => {
  it('lists every grant type as supported', () => {
    expect([...SUPPORTED_GRANT_TYPES].sort()).toEqual(['authorization_code', 'client_credentials', 'refresh_token']);
  });

  it.each(Object.values(GrantType))('accepts "%s"', (value) => {
    expect(isSupportedGrantType(value)).toBe(true);
  });

  it.each(['password', 'implicit', 'AUTHORIZATION_CODE', '', undefined, null, 42])('rejects %j', (value) => {
    expect(isSupportedGrantType(value)).toBe(false);
  });
});
