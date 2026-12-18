import { createOAuthTestContext, SPA_REDIRECT } from '../../../testing/oauth-fixtures.js';
import { ResolveLoginClientUseCase } from './resolve-login-client.usecase.js';

describe('ResolveLoginClientUseCase', () => {
  const setup = async () => new ResolveLoginClientUseCase((await createOAuthTestContext()).clients);

  it('returns the client when the redirect URI is registered', async () => {
    const client = await (await setup()).execute('spa', SPA_REDIRECT);
    expect(client.clientId).toBe('spa');
  });

  it('rejects an unknown client', async () => {
    await expect((await setup()).execute('nobody', SPA_REDIRECT)).rejects.toMatchObject({ code: 'invalid_client' });
  });

  it('rejects a client that cannot log users in', async () => {
    await expect((await setup()).execute('service', SPA_REDIRECT)).rejects.toMatchObject({ code: 'invalid_client' });
  });

  it.each(['http://evil.example/callback', `${SPA_REDIRECT}/extra`, `${SPA_REDIRECT}?x=1`])(
    'rejects the unregistered redirect URI %j',
    async (redirectUri) => {
      await expect((await setup()).execute('spa', redirectUri)).rejects.toMatchObject({
        code: 'invalid_request',
        redirectTo: undefined,
      });
    },
  );
});
