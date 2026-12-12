import { Inject, Injectable } from '@nestjs/common';
import { ConflictError } from '../../domain/shared/errors/conflict.error.js';
import { User } from '../../domain/user/entities/user.entity.js';
import { UserErrorCode } from '../../domain/user/errors/user.error-codes.js';
import type { UserRepository } from '../../domain/user/repositories/user.repository.js';
import { Email } from '../../domain/user/value-objects/email.vo.js';
import { Password } from '../../domain/user/value-objects/password.vo.js';
import { SHARED_DI } from '../shared/di-tokens.js';
import type { PasswordHasher } from '../shared/ports/password-hasher.js';
import { USER_DI } from './di-tokens.js';

export type RegisterUserInput = {
  name: string;
  email: string;
  password: string;
};

@Injectable()
export class RegisterUserUseCase {
  constructor(
    @Inject(USER_DI.UserRepository) private readonly users: UserRepository,
    @Inject(SHARED_DI.PasswordHasher) private readonly hasher: PasswordHasher,
  ) {}

  async execute(input: RegisterUserInput): Promise<User> {
    const email = Email.create(input.email);
    const password = Password.create(input.password);

    if (await this.users.findByEmail(email)) {
      throw new ConflictError('E-mail already registered.', UserErrorCode.EMAIL_ALREADY_REGISTERED);
    }

    const passwordHash = await this.hasher.hash(password.value);
    return this.users.add(User.create({ name: input.name, email, password: passwordHash }));
  }
}
