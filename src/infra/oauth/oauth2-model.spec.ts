import { Logger } from '@nestjs/common';
import {
  createOAuthTestContext,
  type OAuthTestContext,
  pkcePair,
  SPA_REDIRECT,
  STATE,
} from '../../testing/oauth-fixtures.js';

describe('OAuth2 server + model', () => {
  let ctx: OAuthTestContext;

  beforeEach(async () => {
    ctx = await createOAuthTestContext();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('client_credentials', () => {
    it('issues a signed JWT with the client as subject', async () => {
      const res = await ctx.token({ grant_type: 'client_credentials' }, ctx.basic('service', 'service-secret'));

      expect(res.status).toBe(200);
      expect(res.body.token_type).toBe('Bearer');
      expect(res.body.refresh_token).toBeUndefined();
      expect(res.body.scope).toBe('orders:read orders:write');

      const claims = ctx.signer.verify(res.body.access_token)?.toJSON();
      expect(claims).toMatchObject({ iss: ctx.config.issuer, sub: 'service', client_id: 'service' });
      expect(claims).not.toHaveProperty('sid');
    });

    it('narrows the scope when asked', async () => {
      const res = await ctx.token(
        { grant_type: 'client_credentials', scope: 'orders:read' },
        ctx.basic('service', 'service-secret'),
      );
      expect(res.body.scope).toBe('orders:read');
    });

    it('rejects a scope the client does not own', async () => {
      const res = await ctx.token(
        { grant_type: 'client_credentials', scope: 'admin' },
        ctx.basic('service', 'service-secret'),
      );
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('invalid_scope');
    });

    it('rejects a wrong secret', async () => {
      const res = await ctx.token({ grant_type: 'client_credentials' }, ctx.basic('service', 'wrong'));
      expect(res.status).toBe(401);
      expect(res.body.error).toBe('invalid_client');
    });

    it('rejects a client without the grant', async () => {
      const res = await ctx.token({ grant_type: 'client_credentials' }, ctx.basic('web', 'web-secret'));
      expect(res.body.error).toBe('unauthorized_client');
    });
  });

  describe('authorization_code + PKCE', () => {
    it('exchanges a code for access and refresh tokens', async () => {
      const res = await ctx.authorizationCodeFlow();

      expect(res.status).toBe(200);
      expect(res.body.refresh_token).toEqual(expect.any(String));
      expect(ctx.signer.verify(res.body.access_token)?.toJSON()).toMatchObject({
        sub: '1',
        client_id: 'spa',
        scope: 'read write',
      });
    });

    it('stores only hashes of codes and refresh tokens', async () => {
      const res = await ctx.authorizationCodeFlow();
      const stored = ctx.refreshTokens.tokens[0];
      expect(stored?.tokenHash).not.toBe(res.body.refresh_token);
      expect(stored?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    });

    it('requires a code_challenge', async () => {
      const { error } = await ctx.authorize({ response_type: 'code', client_id: 'spa', redirect_uri: SPA_REDIRECT });
      expect(error?.code).toBe('invalid_request');
    });

    it('rejects the plain PKCE method', async () => {
      const { error } = await ctx.authorize({
        response_type: 'code',
        client_id: 'spa',
        redirect_uri: SPA_REDIRECT,
        code_challenge: pkcePair().verifier,
        code_challenge_method: 'plain',
      });
      expect(error?.code).toBe('invalid_request');
    });

    it('rejects an unregistered redirect_uri without redirecting to it', async () => {
      const { error, location } = await ctx.authorize({
        response_type: 'code',
        client_id: 'spa',
        redirect_uri: 'https://evil.example/cb',
        code_challenge: pkcePair().challenge,
      });
      expect(error?.code).toBe('invalid_client');
      expect(location).toBeUndefined();
    });

    it('redirects scope errors back to the client', async () => {
      const { error, location } = await ctx.authorize({
        response_type: 'code',
        client_id: 'spa',
        redirect_uri: SPA_REDIRECT,
        code_challenge: pkcePair().challenge,
        scope: 'admin',
      });
      expect(error?.code).toBe('invalid_scope');
      expect(location?.searchParams.get('error')).toBe('invalid_scope');
      expect(location?.searchParams.get('state')).toBe(STATE);
    });

    const issueCode = async () => {
      const { verifier, challenge } = pkcePair();
      const { location } = await ctx.authorize({
        response_type: 'code',
        client_id: 'spa',
        redirect_uri: SPA_REDIRECT,
        code_challenge: challenge,
      });
      return { code: location?.searchParams.get('code') as string, verifier };
    };

    it('rejects a wrong code_verifier and burns the code', async () => {
      const { code, verifier } = await issueCode();
      const exchange = (codeVerifier: string) =>
        ctx.token({
          grant_type: 'authorization_code',
          client_id: 'spa',
          code,
          redirect_uri: SPA_REDIRECT,
          code_verifier: codeVerifier,
        });

      expect((await exchange('b'.repeat(50))).body.error).toBe('invalid_grant');
      expect((await exchange(verifier)).body.error).toBe('invalid_grant');
    });

    it('accepts a code only once', async () => {
      const { code, verifier } = await issueCode();
      const body = {
        grant_type: 'authorization_code',
        client_id: 'spa',
        code,
        redirect_uri: SPA_REDIRECT,
        code_verifier: verifier,
      };

      expect((await ctx.token(body)).status).toBe(200);
      expect((await ctx.token(body)).body.error).toBe('invalid_grant');
    });

    describe('when a used code is presented again', () => {
      const exchangeTwice = async () => {
        const { code, verifier } = await issueCode();
        const body = {
          grant_type: 'authorization_code',
          client_id: 'spa',
          code,
          redirect_uri: SPA_REDIRECT,
          code_verifier: verifier,
        };
        const first = await ctx.token(body);
        const second = await ctx.token(body);
        return { first, second };
      };

      it('revokes the access token it was exchanged for', async () => {
        const { first, second } = await exchangeTwice();
        expect(second.body.error).toBe('invalid_grant');

        const jti = ctx.signer.verify(first.body.access_token)?.jti as string;
        expect(await ctx.revokedAccessTokens.isRevoked(jti)).toBe(true);
      });

      it('revokes the refresh token family it was exchanged for', async () => {
        const { first } = await exchangeTwice();
        const refresh = await ctx.token({
          grant_type: 'refresh_token',
          client_id: 'spa',
          refresh_token: first.body.refresh_token,
        });
        expect(refresh.body.error).toBe('invalid_grant');
      });

      it('revokes the access tokens issued by later refreshes', async () => {
        const { code, verifier } = await issueCode();
        const body = {
          grant_type: 'authorization_code',
          client_id: 'spa',
          code,
          redirect_uri: SPA_REDIRECT,
          code_verifier: verifier,
        };
        const first = await ctx.token(body);
        const refreshed = await ctx.token({
          grant_type: 'refresh_token',
          client_id: 'spa',
          refresh_token: first.body.refresh_token,
        });
        expect(refreshed.status).toBe(200);

        await ctx.token(body);
        expect(await ctx.model.getAccessToken(refreshed.body.access_token)).toBeNull();
      });

      it('issues nothing if the reuse happens while the exchange is running', async () => {
        const { code, verifier } = await issueCode();
        const record = ctx.codes.recordIssuedTokens.bind(ctx.codes);
        vi.spyOn(ctx.codes, 'recordIssuedTokens').mockImplementation(async (codeHash, issued) => {
          await ctx.codes.flagReuse(codeHash); // a concurrent request presents the same code
          return record(codeHash, issued);
        });

        const res = await ctx.token({
          grant_type: 'authorization_code',
          client_id: 'spa',
          code,
          redirect_uri: SPA_REDIRECT,
          code_verifier: verifier,
        });
        expect(res.body.error).toBe('invalid_grant');
        expect(ctx.refreshTokens.tokens).toHaveLength(0);
      });
    });

    it('rejects the code once the user is deleted', async () => {
      const { code, verifier } = await issueCode();
      ctx.users.users.delete(1);
      const res = await ctx.token({
        grant_type: 'authorization_code',
        client_id: 'spa',
        code,
        redirect_uri: SPA_REDIRECT,
        code_verifier: verifier,
      });
      expect(res.body.error).toBe('invalid_grant');
    });

    it('rejects a code issued to another client', async () => {
      const { code, verifier } = await issueCode();
      const res = await ctx.token(
        { grant_type: 'authorization_code', code, redirect_uri: SPA_REDIRECT, code_verifier: verifier },
        ctx.basic('web', 'web-secret'),
      );
      expect(res.body.error).toBe('invalid_grant');
    });

    it('requires the secret of a confidential client even with PKCE', async () => {
      const res = await ctx.authorizationCodeFlow('web');
      expect(res.body.error).toBe('invalid_client');
    });

    it('omits the refresh token for clients without the refresh_token grant', async () => {
      const res = await ctx.authorizationCodeFlow('no-refresh');
      expect(res.status).toBe(200);
      expect(res.body.refresh_token).toBeUndefined();
      expect(ctx.refreshTokens.tokens).toHaveLength(0);
    });
  });

  describe('roles', () => {
    const accessClaims = (res: { body: Record<string, any> }) => ctx.signer.verify(res.body.access_token);

    it("puts the user's roles in that client into the token", async () => {
      ctx.roles.grant(1, 'spa', 'operator');
      ctx.roles.grant(1, 'spa', 'admin');

      expect(accessClaims(await ctx.authorizationCodeFlow('spa'))?.roles).toEqual(['admin', 'operator']);
    });

    it('ignores roles the user holds in other clients', async () => {
      ctx.roles.grant(1, 'spa', 'admin');

      expect(accessClaims(await ctx.authorizationCodeFlow('no-refresh'))?.roles).toEqual([]);
    });

    it('gives client_credentials tokens no roles', async () => {
      const res = await ctx.token({ grant_type: 'client_credentials' }, ctx.basic('service', 'service-secret'));
      expect(accessClaims(res)?.roles).toEqual([]);
    });

    it('applies role changes on the next refresh', async () => {
      ctx.roles.grant(1, 'spa', 'admin');
      const first = await ctx.authorizationCodeFlow('spa');
      ctx.roles.revokeAll(1);

      const refreshed = await ctx.token({
        grant_type: 'refresh_token',
        client_id: 'spa',
        refresh_token: first.body.refresh_token,
      });
      expect(accessClaims(refreshed)?.roles).toEqual([]);
    });
  });

  describe('refresh_token', () => {
    const refresh = (refreshToken: string, extra: Record<string, string> = {}) =>
      ctx.token({ grant_type: 'refresh_token', client_id: 'spa', refresh_token: refreshToken, ...extra });

    it('gives the access tokens of one login the sid of its refresh token family', async () => {
      const first = await ctx.authorizationCodeFlow();
      const second = await refresh(first.body.refresh_token);
      const other = await ctx.authorizationCodeFlow();

      const sid = (token: string) => ctx.signer.verify(token)?.sessionId;
      const [family] = new Set(ctx.refreshTokens.tokens.slice(0, 2).map((t) => t.familyId));
      expect(sid(first.body.access_token)).toBe(family);
      expect(sid(second.body.access_token)).toBe(family);
      expect(sid(other.body.access_token)).not.toBe(family);
    });

    it('rotates the refresh token', async () => {
      const first = await ctx.authorizationCodeFlow();
      const second = await refresh(first.body.refresh_token);

      expect(second.status).toBe(200);
      expect(second.body.refresh_token).not.toBe(first.body.refresh_token);
      expect((await refresh(second.body.refresh_token)).status).toBe(200);
    });

    it('revokes the whole family when a rotated token is reused', async () => {
      const first = await ctx.authorizationCodeFlow();
      const second = await refresh(first.body.refresh_token);

      // An attacker replays the old token…
      expect((await refresh(first.body.refresh_token)).body.error).toBe('invalid_grant');
      // …and the legitimate, newer token dies with it.
      expect((await refresh(second.body.refresh_token)).body.error).toBe('invalid_grant');
      expect(await ctx.model.getAccessToken(second.body.access_token)).toBeNull();
    });

    it('keeps the old token usable when saving the new one fails', async () => {
      const first = await ctx.authorizationCodeFlow();
      vi.spyOn(ctx.refreshTokens, 'save').mockRejectedValueOnce(new Error('connection lost'));
      vi.spyOn(Logger, 'error').mockImplementation(() => {});

      const failed = await refresh(first.body.refresh_token);
      expect(failed.status).toBe(500);
      expect(failed.body.error).toBe('server_error');
      expect((await refresh(first.body.refresh_token)).status).toBe(200);
    });

    it('keeps the family revoked when the reuse is rejected', async () => {
      const first = await ctx.authorizationCodeFlow();
      await refresh(first.body.refresh_token);
      await refresh(first.body.refresh_token);

      expect(ctx.refreshTokens.tokens.every((token) => token.revokedAt !== null)).toBe(true);
    });

    it('keeps the family expiry when rotating', async () => {
      const first = await ctx.authorizationCodeFlow();
      const original = ctx.refreshTokens.tokens[0]?.expiresAt as Date;
      await refresh(first.body.refresh_token);
      expect(ctx.refreshTokens.tokens[1]?.expiresAt.getTime()).toBe(original.getTime());
    });

    it('can narrow but not widen the scope', async () => {
      const first = await ctx.authorizationCodeFlow();
      const narrowed = await refresh(first.body.refresh_token, { scope: 'read' });
      expect(narrowed.body.scope).toBe('read');

      const widened = await refresh(narrowed.body.refresh_token, { scope: 'read write' });
      expect(widened.body.error).toBe('invalid_scope');
    });

    it('rejects a refresh token presented by another client', async () => {
      const first = await ctx.authorizationCodeFlow();
      const res = await ctx.token(
        { grant_type: 'refresh_token', refresh_token: first.body.refresh_token },
        ctx.basic('web', 'web-secret'),
      );
      expect(res.body.error).toBe('invalid_grant');
    });

    it('stops working once the user is deleted', async () => {
      const first = await ctx.authorizationCodeFlow();
      ctx.users.users.delete(1);
      expect((await refresh(first.body.refresh_token)).body.error).toBe('invalid_grant');
    });
  });
});
