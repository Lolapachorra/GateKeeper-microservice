import { Inject, Injectable } from '@nestjs/common';
import type { User } from '../../domain/user/entities/user.entity.js';
import type { UserRepository } from '../../domain/user/repositories/user.repository.js';
import { Email } from '../../domain/user/value-objects/email.vo.js';
import { SHARED_DI } from '../shared/di-tokens.js';
import type { PasswordHasher } from '../shared/ports/password-hasher.js';
import { USER_DI } from './di-tokens.js';

/** Checks e-mail and password. Returns null on any failure, without saying which. */
@Injectable()
export class AuthenticateUserUseCase {
  /** Hash checked when the user does not exist, so both paths take the same time. to prevent timing attacks */
  private dummyHash?: Promise<string>;

  constructor(
    @Inject(USER_DI.UserRepository) private readonly users: UserRepository,
    @Inject(SHARED_DI.PasswordHasher) private readonly hasher: PasswordHasher,
  ) {}

  async execute(email: string, password: string): Promise<User | null> {
    const user = await this.users.findByEmail(Email.restore(email));

    if (!user) {
      this.dummyHash ??= this.hasher.hash('dummy-password');
      await this.hasher.verify(password, await this.dummyHash);
      return null;
    }

    return (await this.hasher.verify(password, user.password)) ? user : null;
  }
}
