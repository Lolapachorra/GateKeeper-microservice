import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SHARED_DI } from '../../../application/shared/di-tokens.js';
import { USER_DI } from '../../../application/user/di-tokens.js';
import { ExceptionsFilter } from '../../../infra/shared/helpers/exceptions-filter.helper.js';
import { FakePasswordHasher, InMemoryUserRepository } from '../../../testing/oauth-fixtures.js';
import { UserModule } from './user.module.js';

describe('POST /users', () => {
  const body = { name: 'Ada', email: 'ada@example.com', password: 'correct-password' };
  let app: INestApplication;

  beforeEach(async () => {
    const module = await Test.createTestingModule({ imports: [UserModule] })
      .overrideProvider(USER_DI.UserRepository)
      .useValue(new InMemoryUserRepository())
      .overrideProvider(SHARED_DI.PasswordHasher)
      .useValue(new FakePasswordHasher())
      .compile();
    app = module.createNestApplication();
    // Same global setup as main.ts.
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.useGlobalFilters(new ExceptionsFilter());
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  const post = (data: object) => request(app.getHttpServer()).post('/users').send(data);

  it('creates the user and answers 201 without a body', async () => {
    const res = await post(body);

    expect(res.status).toBe(201);
    expect(res.text).toBe('');
  });

  it('answers 409 when the e-mail is taken', async () => {
    await post(body);
    const res = await post(body);

    expect(res.status).toBe(409);
    expect(res.body.errorCode).toBe('user.email_already_registered');
  });

  it.each([
    ['a short password', { password: '1234567' }],
    ['a password too long to log in with', { password: 'p'.repeat(256) }],
    ['an invalid e-mail', { email: 'ada' }],
    ['an empty name', { name: '' }],
    ['a blank name', { name: '   ' }],
    ['an unknown field', { roles: ['admin'] }],
  ])('answers 400 to %s', async (_case, overrides) => {
    expect((await post({ ...body, ...overrides })).status).toBe(400);
  });
});
