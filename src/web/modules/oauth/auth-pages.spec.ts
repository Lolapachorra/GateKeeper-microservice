import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { OAUTH_DI } from '../../../application/oauth/di-tokens.js';
import { SHARED_DI } from '../../../application/shared/di-tokens.js';
import { USER_DI } from '../../../application/user/di-tokens.js';
import { OAuthClient } from '../../../domain/oauth/entities/oauth-client.entity.js';
import { ClientBranding } from '../../../domain/oauth/value-objects/client-branding.vo.js';
import { Email } from '../../../domain/user/value-objects/email.vo.js';
import { ExceptionsFilter } from '../../../infra/shared/helpers/exceptions-filter.helper.js';
import {
  ADA,
  createOAuthTestContext,
  FakePasswordHasher,
  InMemoryUnitOfWork,
  type OAuthTestContext,
  pkcePair,
  SPA_REDIRECT,
  STATE,
} from '../../../testing/oauth-fixtures.js';
import { OAuthModule } from './oauth.module.js';

const DEEP_LINK = 'ondetembanheiroapp://callback';

describe('Login pages', () => {
  let app: INestApplication;
  let ctx: OAuthTestContext;
  const pkce = pkcePair();

  beforeEach(async () => {
    ctx = await createOAuthTestContext();
    await ctx.clients.save(
      OAuthClient.create({
        clientId: 'mobile',
        clientSecretHash: null,
        name: 'Onde tem <banheiro>?',
        redirectUris: [DEEP_LINK],
        grantTypes: ['authorization_code', 'refresh_token'],
        scopes: ['read'],
        branding: ClientBranding.create({
          primaryColor: '#3b82f6',
          backgroundColor: '#eff6ff',
          logoUrl: 'https://cdn.example.com/logo.png',
        }),
      }),
    );

    const hasher = new FakePasswordHasher();
    const module = await Test.createTestingModule({ imports: [OAuthModule] })
      .overrideProvider(OAUTH_DI.Config)
      .useValue(ctx.config)
      .overrideProvider(OAUTH_DI.TokenSigner)
      .useValue(ctx.signer)
      .overrideProvider(OAUTH_DI.ClientRepository)
      .useValue(ctx.clients)
      .overrideProvider(OAUTH_DI.AuthorizationCodeRepository)
      .useValue(ctx.codes)
      .overrideProvider(OAUTH_DI.RefreshTokenRepository)
      .useValue(ctx.refreshTokens)
      .overrideProvider(OAUTH_DI.RevokedAccessTokenRepository)
      .useValue(ctx.revokedAccessTokens)
      .overrideProvider(OAUTH_DI.RoleRepository)
      .useValue(ctx.roles)
      .overrideProvider(OAUTH_DI.ClientSecretHasher)
      .useValue(hasher)
      .overrideProvider(USER_DI.UserRepository)
      .useValue(ctx.users)
      .overrideProvider(SHARED_DI.PasswordHasher)
      .useValue(hasher)
      .overrideProvider(SHARED_DI.UnitOfWork)
      .useValue(new InMemoryUnitOfWork(ctx.refreshTokens))
      .compile();

    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.useGlobalFilters(new ExceptionsFilter());
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  const params = (overrides: Record<string, string> = {}) => ({
    response_type: 'code',
    client_id: 'spa',
    redirect_uri: SPA_REDIRECT,
    code_challenge: pkce.challenge,
    code_challenge_method: 'S256',
    state: STATE,
    ...overrides,
  });

  const csrfFrom = (html: string) => html.match(/name="csrf_token" value="([^"]+)"/)?.[1] as string;

  const openPage = async (path: 'authorize' | 'register', overrides: Record<string, string> = {}) => {
    const agent = request.agent(app.getHttpServer());
    const page = await agent.get(`/oauth/${path}`).query(params(overrides));
    return { agent, page, csrf: csrfFrom(page.text) };
  };

  describe('GET /oauth/authorize', () => {
    it('renders the login form with the OAuth params and a CSRF token', async () => {
      const { page, csrf } = await openPage('authorize');

      expect(page.status).toBe(200);
      expect(page.headers['content-type']).toMatch(/^text\/html/);
      expect(page.headers['set-cookie']?.[0]).toMatch(/^gk_csrf=[\w-]{43};.*HttpOnly.*SameSite=Lax/);
      expect(csrf).toMatch(/^[\w-]{43}$/);
      expect(page.text).toContain(`name="code_challenge" value="${pkce.challenge}"`);
      expect(page.text).toContain(`name="state" value="${STATE}"`);
      expect(page.text).toContain('action="login"');
    });

    it('sends headers that keep the page out of frames and caches', async () => {
      const { page } = await openPage('authorize');

      expect(page.headers['x-frame-options']).toBe('DENY');
      expect(page.headers['cache-control']).toBe('no-store');
      expect(page.headers['content-security-policy']).toContain("frame-ancestors 'none'");
      expect(page.headers['content-security-policy']).toContain("form-action 'self' http://localhost:5173");
      expect(page.headers['content-security-policy']).toContain("img-src 'none'");
    });

    it('uses the neutral look for a client without branding', async () => {
      const { page } = await openPage('authorize');

      expect(page.text).toContain(':root{--primary:#111827;--on-primary:#ffffff;--bg:#f3f4f6}');
      expect(page.text.match(/:root\{/g)).toHaveLength(1);
      expect(page.text).not.toContain('class="logo"');
    });

    it("uses the client's branding and escapes its name", async () => {
      const { page } = await openPage('authorize', { client_id: 'mobile', redirect_uri: DEEP_LINK });

      expect(page.text).toContain('--primary:#3b82f6');
      expect(page.text).toContain('--bg:#eff6ff');
      expect(page.text).toContain('<img class="logo" src="https://cdn.example.com/logo.png"');
      expect(page.text).toContain('Onde tem &lt;banheiro&gt;?');
      expect(page.text).not.toContain('<banheiro>');
      expect(page.headers['content-security-policy']).toContain('img-src https://cdn.example.com');
      expect(page.headers['content-security-policy']).toContain("form-action 'self' ondetembanheiroapp:");
    });

    it.each([
      ['an unregistered redirect_uri', { redirect_uri: 'https://evil.example/callback' }],
      ['an unknown client', { client_id: 'nobody' }],
      ['a client that cannot log users in', { client_id: 'service' }],
      ['a missing PKCE challenge', { code_challenge: '' }],
    ])('shows an error page, without redirecting, for %s', async (_case, overrides) => {
      const { page } = await openPage('authorize', overrides);

      expect(page.status).toBe(400);
      expect(page.headers['content-type']).toMatch(/^text\/html/);
      expect(page.headers.location).toBeUndefined();
      expect(page.text).toContain('Não foi possível abrir o login');
    });

    it('escapes the params it puts back in the page', async () => {
      const { page } = await openPage('authorize', { state: '"><script>alert(1)</script>' });

      expect(page.status).toBe(200);
      expect(page.text).not.toContain('<script>');
      expect(page.text).toContain('&quot;&gt;&lt;script&gt;');
    });
  });

  describe('POST /oauth/login', () => {
    it('redirects to the app with a code that the app can exchange for tokens', async () => {
      const { agent, csrf } = await openPage('authorize');
      const res = await agent
        .post('/oauth/login')
        .type('form')
        .send({ ...params(), ...ADA, csrf_token: csrf });

      expect(res.status).toBe(303);
      const location = new URL(res.headers.location);
      expect(`${location.origin}${location.pathname}`).toBe(SPA_REDIRECT);
      expect(location.searchParams.get('state')).toBe(STATE);
      expect(location.searchParams.get('iss')).toBe(ctx.config.issuer);

      const tokens = await ctx.token({
        grant_type: 'authorization_code',
        client_id: 'spa',
        code: location.searchParams.get('code') as string,
        redirect_uri: SPA_REDIRECT,
        code_verifier: pkce.verifier,
      });
      expect(tokens.status).toBe(200);
      expect(tokens.body.access_token).toEqual(expect.any(String));
    });

    it('redirects to the deep link of a native app', async () => {
      const overrides = { client_id: 'mobile', redirect_uri: DEEP_LINK };
      const { agent, csrf } = await openPage('authorize', overrides);
      const res = await agent
        .post('/oauth/login')
        .type('form')
        .send({ ...params(overrides), ...ADA, csrf_token: csrf });

      expect(res.status).toBe(303);
      expect(res.headers.location).toMatch(/^ondetembanheiroapp:\/\/callback\?code=/);
    });

    it('shows the form again on a wrong password, keeping the e-mail but not the password', async () => {
      const { agent, csrf } = await openPage('authorize');
      const res = await agent
        .post('/oauth/login')
        .type('form')
        .send({ ...params(), email: ADA.email, password: 'wrong-password', csrf_token: csrf });

      expect(res.status).toBe(401);
      expect(res.headers.location).toBeUndefined();
      expect(res.text).toContain('E-mail ou senha incorretos.');
      expect(res.text).toContain(`value="${ADA.email}"`);
      expect(res.text).not.toContain('wrong-password');
    });

    it('refuses a form sent without the CSRF cookie', async () => {
      const { csrf } = await openPage('authorize');
      const res = await request(app.getHttpServer())
        .post('/oauth/login')
        .type('form')
        .send({ ...params(), ...ADA, csrf_token: csrf });

      expect(res.status).toBe(403);
      expect(res.headers.location).toBeUndefined();
      expect(res.text).toContain('Sua sessão expirou');
    });

    it('refuses a CSRF token that does not match the cookie', async () => {
      const { agent } = await openPage('authorize');
      const res = await agent
        .post('/oauth/login')
        .type('form')
        .send({ ...params(), ...ADA, csrf_token: 'x'.repeat(43) });

      expect(res.status).toBe(403);
    });

    it('sends OAuth errors back to the app when the redirect URI is trusted', async () => {
      const { agent, csrf } = await openPage('authorize', { scope: 'admin' });
      const res = await agent
        .post('/oauth/login')
        .type('form')
        .send({ ...params({ scope: 'admin' }), ...ADA, csrf_token: csrf });

      expect(res.status).toBe(303);
      expect(new URL(res.headers.location).searchParams.get('error')).toBe('invalid_scope');
    });

    it('never redirects to an unregistered redirect URI', async () => {
      const { agent, csrf } = await openPage('authorize');
      const res = await agent
        .post('/oauth/login')
        .type('form')
        .send({ ...params({ redirect_uri: 'https://evil.example/callback' }), ...ADA, csrf_token: csrf });

      expect(res.status).toBe(400);
      expect(res.headers.location).toBeUndefined();
    });
  });

  describe('register', () => {
    const newUser = { name: 'Grace', email: 'grace@example.com', password: 'a-long-password' };

    const submit = async (fields: Record<string, string>) => {
      const { agent, csrf } = await openPage('register');
      return agent
        .post('/oauth/register')
        .type('form')
        .send({ ...params(), password_confirmation: fields.password, csrf_token: csrf, ...fields });
    };

    it('renders the register form linking back to the login', async () => {
      const { page } = await openPage('register');

      expect(page.status).toBe(200);
      expect(page.text).toContain('action="register"');
      expect(page.text).toContain('href="authorize?');
    });

    it('creates the account and logs the user in', async () => {
      const res = await submit(newUser);

      expect(res.status).toBe(303);
      expect(new URL(res.headers.location).searchParams.get('code')).toEqual(expect.any(String));
      expect(await ctx.users.findByEmail(Email.create(newUser.email))).not.toBeNull();
    });

    it.each([
      ['an e-mail already registered', { ...newUser, email: ADA.email }, 409, 'Este e-mail já está cadastrado.'],
      ['a short password', { ...newUser, password: 'short' }, 400, 'A senha precisa ter pelo menos 8 caracteres.'],
      ['an invalid e-mail', { ...newUser, email: 'not-an-email' }, 400, 'Informe um e-mail válido.'],
      [
        'passwords that do not match',
        { ...newUser, password_confirmation: 'another-password' },
        400,
        'As senhas não conferem.',
      ],
    ])('shows the form again for %s', async (_case, fields, status, message) => {
      const res = await submit(fields);

      expect(res.status).toBe(status);
      expect(res.headers.location).toBeUndefined();
      expect(res.text).toContain(message);
      expect(res.text).toContain(`value="${fields.name}"`);
    });
  });
});
