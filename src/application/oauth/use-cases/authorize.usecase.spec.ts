import { OAuthClient } from '../../../domain/oauth/entities/oauth-client.entity.js';
import {
  ADA,
  createOAuthTestContext,
  type OAuthTestContext,
  pkcePair,
  SPA_REDIRECT,
  STATE,
} from '../../../testing/oauth-fixtures.js';

describe('AuthorizeUseCase', () => {
  let ctx: OAuthTestContext;

  beforeEach(async () => {
    ctx = await createOAuthTestContext();
  });

  const params = (overrides: Record<string, string> = {}) => ({
    response_type: 'code',
    client_id: 'spa',
    redirect_uri: SPA_REDIRECT,
    code_challenge: pkcePair().challenge,
    state: STATE,
    ...overrides,
  });

  const authorize = (credentials = ADA, overrides: Record<string, string> = {}) =>
    ctx.authorizeUseCase.execute({ ...credentials, request: { headers: {}, params: params(overrides) } });

  it('redirects with a code, the state and the issuer (RFC 9207)', async () => {
    const url = new URL((await authorize()).redirectTo);

    expect(`${url.origin}${url.pathname}`).toBe(SPA_REDIRECT);
    expect(url.searchParams.get('code')).toEqual(expect.any(String));
    expect(url.searchParams.get('state')).toBe(STATE);
    expect(url.searchParams.get('iss')).toBe(ctx.config.issuer);
  });

  it.each([
    ['a wrong password', { ...ADA, password: 'wrong' }],
    ['an unknown e-mail', { ...ADA, email: 'nobody@example.com' }],
  ])('denies access with %s, without redirecting', async (_case, credentials) => {
    await expect(authorize(credentials)).rejects.toMatchObject({ code: 'access_denied', redirectTo: undefined });
  });

  it('adds the issuer to error redirects too', async () => {
    const error = await authorize(ADA, { scope: 'admin' }).catch((e) => e);

    expect(error.code).toBe('invalid_scope');
    const url = new URL(error.redirectTo);
    expect(url.searchParams.get('error')).toBe('invalid_scope');
    expect(url.searchParams.get('iss')).toBe(ctx.config.issuer);
  });

  it('accepts the e-mail in any case', async () => {
    const { redirectTo } = await authorize({ ...ADA, email: ' Ada@Example.COM ' });
    expect(new URL(redirectTo).searchParams.get('code')).toEqual(expect.any(String));
  });

  it('requires a state', async () => {
    const error = await authorize(ADA, { state: '' }).catch((e) => e);

    expect(error.code).toBe('invalid_request');
    expect(error.message).toMatch(/state/);
  });

  it('redirects to the deep link of a native app', async () => {
    const deepLink = 'ondetembanheiroapp://callback';
    await ctx.clients.save(
      OAuthClient.create({
        clientId: 'mobile',
        clientSecretHash: null,
        name: 'Mobile',
        redirectUris: [deepLink],
        grantTypes: ['authorization_code', 'refresh_token'],
        scopes: ['read'],
      }),
    );

    const { redirectTo } = await authorize(ADA, { client_id: 'mobile', redirect_uri: deepLink });

    expect(redirectTo.startsWith(`${deepLink}?`)).toBe(true);
    const { searchParams } = new URL(redirectTo);
    expect(searchParams.get('code')).toEqual(expect.any(String));
    expect(searchParams.get('state')).toBe(STATE);
  });

  it('does not redirect to an unregistered redirect_uri', async () => {
    const error = await authorize(ADA, { redirect_uri: 'https://evil.example/cb' }).catch((e) => e);

    expect(error.code).toBe('invalid_client');
    expect(error.redirectTo).toBeUndefined();
  });
});
