import { Module } from '@nestjs/common';
import { SHARED_DI } from '../../../application/shared/di-tokens.js';
import { USER_DI } from '../../../application/user/di-tokens.js';
import { RegisterUserUseCase } from '../../../application/user/register-user.usecase.js';
import { TypeormUserRepository } from '../../../infra/database/typeorm/gatekepper/repositories/typeorm-user.repository.js';
import { ScryptPasswordHasher } from '../../../infra/oauth/crypto/scrypt-password-hasher.js';
import { UserController } from './controllers/index.js';

@Module({
  controllers: [UserController],
  providers: [
    { provide: SHARED_DI.PasswordHasher, useClass: ScryptPasswordHasher },
    { provide: USER_DI.UserRepository, useClass: TypeormUserRepository },
    RegisterUserUseCase,
  ],
})
export class UserModule {}
