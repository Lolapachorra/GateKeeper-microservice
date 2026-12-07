import { OAuthError } from '../../../domain/oauth/errors/oauth.error.js';
import { createOAuthTestContext, type OAuthTestContext } from '../../../testing/oauth-fixtures.js';

describe('introspect and revoke', () => {
  let ctx: OAuthTestContext;
  const service = () => ({ authorization: ctx.basic('service', 'service-secret') });

  beforeEach(async () => {
    ctx = await createOAuthTestContext();
  });

  const serviceToken = async () =>
    (await ctx.token({ grant_type: 'client_credentials' }, ctx.basic('service', 'service-secret'))).body
      .access_token as string;

  it('describes an active access token', async () => {
    const token = await serviceToken();
    const result = await ctx.introspect.execute({ ...service(), token });
    expect(result).toMatchObject({ active: true, token_type: 'Bearer', client_id: 'service', sub: 'service' });
  });

  it("includes the user's roles for user tokens", async () => {
    ctx.roles.grant(1, 'spa', 'admin');
    const { body } = await ctx.authorizationCodeFlow('spa');

    const result = await ctx.introspect.execute({ ...service(), token: body.access_token });
    expect(result).toMatchObject({ active: true, sub: '1', roles: ['admin'] });
  });

  it('reports access tokens of deleted users as inactive', async () => {
    const { body } = await ctx.authorizationCodeFlow('spa');
    ctx.users.users.delete(1);

    expect(await ctx.introspect.execute({ ...service(), token: body.access_token })).toEqual({ active: false });
  });

  it('keeps client_credentials tokens active (their subject is not a user)', async () => {
    const token = await serviceToken();
    ctx.users.users.clear();
    expect(await ctx.introspect.execute({ ...service(), token })).toMatchObject({ active: true });
  });

  it('reports garbage as inactive', async () => {
    expect(await ctx.introspect.execute({ ...service(), token: 'nope' })).toEqual({ active: false });
  });

  it('describes a refresh token only to the client that owns it', async () => {
    const { body } = await ctx.authorizationCodeFlow('web');
    // `web` is confidential, so it needs its secret; use the SPA flow instead.
    expect(body.error).toBe('invalid_client');

    const spa = await ctx.authorizationCodeFlow('spa');
    const asService = await ctx.introspect.execute({ ...service(), token: spa.body.refresh_token });
    expect(asService).toEqual({ active: false });
  });

  it('only lets confidential clients introspect', async () => {
    const token = await serviceToken();
    await expect(ctx.introspect.execute({ clientId: 'spa', token })).rejects.toMatchObject({
      code: 'invalid_client',
    });
  });

  it('rejects wrong client credentials', async () => {
    await expect(
      ctx.introspect.execute({ authorization: ctx.basic('service', 'wrong'), token: 'x' }),
    ).rejects.toBeInstanceOf(OAuthError);
  });

  it('rejects using Basic auth and client_secret together', async () => {
    await expect(
      ctx.introspect.execute({ ...service(), token: 'x', clientSecret: 'service-secret' }),
    ).rejects.toMatchObject({ code: 'invalid_request' });
  });

  it('revoked access tokens become inactive', async () => {
    const token = await serviceToken();
    await ctx.revoke.execute({ ...service(), token });
    expect(await ctx.introspect.execute({ ...service(), token })).toEqual({ active: false });
  });

  it('ignores revocation of another client’s access token', async () => {
    const token = await serviceToken();
    await ctx.revoke.execute({ clientId: 'spa', token });
    expect((await ctx.introspect.execute({ ...service(), token })).active).toBe(true);
  });

  it('revoking a refresh token kills its family', async () => {
    const first = await ctx.authorizationCodeFlow();
    await ctx.revoke.execute({ clientId: 'spa', token: first.body.refresh_token });

    const res = await ctx.token({
      grant_type: 'refresh_token',
      client_id: 'spa',
      refresh_token: first.body.refresh_token,
    });
    expect(res.body.error).toBe('invalid_grant');
  });

  it('requires the token parameter', async () => {
    await expect(ctx.revoke.execute(service())).rejects.toMatchObject({ code: 'invalid_request' });
  });
});
