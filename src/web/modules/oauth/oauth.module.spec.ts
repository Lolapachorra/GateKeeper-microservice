import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ExceptionsFilter } from '../../../infra/shared/helpers/exceptions-filter.helper.js';
import { OAuthModule } from './oauth.module.js';

describe('OAuthModule', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [OAuthModule] }).compile();
    app = module.createNestApplication();
    // Same global setup as main.ts.
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.useGlobalFilters(new ExceptionsFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  // Catches providers missing from the module, which only fail when Nest boots.
  it('resolves its dependencies and registers the OAuth routes', () => {
    const document = SwaggerModule.createDocument(app, new DocumentBuilder().build());
    expect(Object.keys(document.paths).sort()).toEqual([
      '/oauth/authorize',
      '/oauth/introspect',
      '/oauth/revoke',
      '/oauth/token',
    ]);
  });

  it('documents error responses with the OAuth error schema', () => {
    const document = SwaggerModule.createDocument(app, new DocumentBuilder().build());
    const responses = document.paths['/oauth/token']?.post?.responses as Record<string, any>;

    expect(responses['200'].content['application/json'].schema.$ref).toMatch(/TokenResponseDto$/);
    expect(responses['400'].content['application/json'].schema.$ref).toMatch(/OAuthErrorResponseDto$/);
    expect(responses['401'].content['application/json'].schema.$ref).toMatch(/OAuthErrorResponseDto$/);
  });

  it('documents one /token body schema per grant, keyed by grant_type', () => {
    const document = SwaggerModule.createDocument(app, new DocumentBuilder().build());
    const body = (document.paths['/oauth/token']!.post!.requestBody as any).content[
      'application/x-www-form-urlencoded'
    ];

    expect(body.schema.discriminator.propertyName).toBe('grant_type');
    expect(Object.keys(body.schema.discriminator.mapping).sort()).toEqual([
      'authorization_code',
      'client_credentials',
      'refresh_token',
    ]);
    expect(Object.keys(body.examples).sort()).toEqual(['authorization_code', 'client_credentials', 'refresh_token']);

    const schemas = document.components?.schemas as Record<string, any>;
    expect(schemas.AuthorizationCodeTokenRequestDto.required).toEqual(
      expect.arrayContaining(['grant_type', 'code', 'redirect_uri', 'code_verifier']),
    );
    expect(schemas.RefreshTokenRequestDto.required).toEqual(expect.arrayContaining(['grant_type', 'refresh_token']));
    expect(schemas.RefreshTokenRequestDto.properties).not.toHaveProperty('code');
  });

  describe('validation errors on /oauth/authorize', () => {
    const body = {
      email: 'ada@example.com',
      password: 'correct-password',
      response_type: 'code',
      client_id: 'spa',
      code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
      state: 'xyz',
    };

    it('answers a missing state as invalid_request', async () => {
      const { state: _state, ...withoutState } = body;
      const res = await request(app.getHttpServer()).post('/oauth/authorize').send(withoutState);

      expect(res.status).toBe(400);
      expect(res.headers['cache-control']).toBe('no-store');
      expect(res.body).toEqual({ error: 'invalid_request', error_description: expect.stringMatching(/state/) });
    });

    it.each(['callback', '/callback', 'ondetembanheiroapp:'])('rejects the redirect_uri %j', async (redirect_uri) => {
      const res = await request(app.getHttpServer())
        .post('/oauth/authorize')
        .send({ ...body, redirect_uri });

      expect(res.status).toBe(400);
      expect(res.body.error_description).toMatch(/redirect_uri/);
    });

    it('accepts the deep link of a native app as redirect_uri', async () => {
      // `state` is missing on purpose: the request stops at validation, before the database.
      const { state: _state, ...withoutState } = body;
      const res = await request(app.getHttpServer())
        .post('/oauth/authorize')
        .send({ ...withoutState, redirect_uri: 'ondetembanheiroapp://callback' });

      expect(res.status).toBe(400);
      expect(res.body.error_description).toMatch(/state/);
      expect(res.body.error_description).not.toMatch(/redirect_uri/);
    });

    it('answers unknown parameters as invalid_request', async () => {
      const res = await request(app.getHttpServer())
        .post('/oauth/authorize')
        .send({ ...body, nonce: 'n' });

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'invalid_request', error_description: expect.stringMatching(/nonce/) });
    });
  });
});
