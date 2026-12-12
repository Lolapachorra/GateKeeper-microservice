import { ILike, QueryFailedError } from 'typeorm';
import { ConflictError } from '../../../../../domain/shared/errors/conflict.error.js';
import type { User } from '../../../../../domain/user/entities/user.entity.js';
import { UserErrorCode } from '../../../../../domain/user/errors/user.error-codes.js';
import type { UserRepository } from '../../../../../domain/user/repositories/user.repository.js';
import type { Email } from '../../../../../domain/user/value-objects/email.vo.js';
import { UserTypeormEntity } from '../entities/user-typeorm.entity.js';
import { UserMapper } from '../mappers/user.mapper.js';
import { TransactionContext } from '../transaction-context.js';

const UNIQUE_VIOLATION = '23505';

export class TypeormUserRepository implements UserRepository {
  private get repository() {
    return TransactionContext.getManager().getRepository(UserTypeormEntity);
  }

  async findById(userId: number): Promise<User | null> {
    const row = await this.repository.findOneBy({ id: userId });
    return row ? UserMapper.toDomain(row) : null;
  }

  async findByEmail(email: Email): Promise<User | null> {
    const row = await this.repository.findOneBy({
      email: ILike(this.escapeLikePattern(email.value)),
    });
    return row ? UserMapper.toDomain(row) : null;
  }

  async add(user: User): Promise<User> {
    try {
      const row = await this.repository.save(UserMapper.toPersistence(user));
      return UserMapper.toDomain(row);
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new ConflictError('E-mail already registered.', UserErrorCode.EMAIL_ALREADY_REGISTERED);
      }
      throw error;
    }
  }

  private isUniqueViolation = (error: unknown): boolean => {
    return error instanceof QueryFailedError && (error.driverError as { code?: string }).code === UNIQUE_VIOLATION;
  };

  private escapeLikePattern = (value: string): string => {
    return value.replace(/[\\%_]/g, '\\$&');
  };
}
