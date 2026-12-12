import { User } from '../../domain/user/entities/user.entity.js';
import { UserErrorCode } from '../../domain/user/errors/user.error-codes.js';
import { Email } from '../../domain/user/value-objects/email.vo.js';
import { FakePasswordHasher, InMemoryUserRepository } from '../../testing/oauth-fixtures.js';
import { AuthenticateUserUseCase } from './authenticate-user.usecase.js';
import { RegisterUserUseCase } from './register-user.usecase.js';

describe('RegisterUserUseCase', () => {
  const input = { name: 'Ada', email: 'Ada@Example.com', password: 'correct-password' };
  let users: InMemoryUserRepository;
  let hasher: FakePasswordHasher;
  let register: RegisterUserUseCase;

  beforeEach(() => {
    users = new InMemoryUserRepository();
    hasher = new FakePasswordHasher();
    register = new RegisterUserUseCase(users, hasher);
  });

  it('stores the user with a normalized e-mail and a hashed password', async () => {
    const user = await register.execute(input);

    expect(user.id).toEqual(expect.any(Number));
    expect(user.email.value).toBe('ada@example.com');
    expect(user.password).toBe(await hasher.hash(input.password));
  });

  it('lets the new user log in', async () => {
    const { id } = await register.execute(input);

    const user = await new AuthenticateUserUseCase(users, hasher).execute(input.email, input.password);
    expect(user?.id).toBe(id);
  });

  it('rejects an e-mail already registered, in any case', async () => {
    await register.execute(input);

    const error = await register.execute({ ...input, email: 'ADA@example.com' }).catch((e) => e);
    expect(error.getStatusCode()).toBe(409);
    expect(error.toResponseBody().errorCode).toBe(UserErrorCode.EMAIL_ALREADY_REGISTERED.toString());
    expect(users.users.size).toBe(1);
  });

  it('rejects a weak password without storing the user', async () => {
    await expect(register.execute({ ...input, password: 'short' })).rejects.toMatchObject({ statusCode: 400 });
    expect(users.users.size).toBe(0);
  });

  it('rejects the e-mail of a deleted user', async () => {
    const now = new Date();
    users.users.set(
      1,
      User.restore({
        id: 1,
        name: 'Ada',
        email: Email.create('ada@example.com'),
        password: 'x',
        createdAt: now,
        updatedAt: now,
        deletedAt: now,
      }),
    );

    await expect(register.execute(input)).rejects.toMatchObject({ statusCode: 409 });
  });
});
