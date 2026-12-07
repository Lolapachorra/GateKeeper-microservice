import { ILike } from 'typeorm';
import { User } from '../../../../../domain/user/entities/user.entity.js';
import type { UserRepository } from '../../../../../domain/user/repositories/user.repository.js';
import { UserTypeormEntity } from '../entities/user-typeorm.entity.js';
import { TransactionContext } from '../transaction-context.js';

export class TypeormUserRepository implements UserRepository {
  private get repository() {
    return TransactionContext.getManager().getRepository(UserTypeormEntity);
  }

  async findById(userId: number): Promise<User | null> {
    const row = await this.repository.findOneBy({ id: userId });
    return row ? toDomain(row) : null;
  }

  /** Case-insensitive, so e-mails stored before normalization are still found. */
  async findByEmail(email: string): Promise<User | null> {
    const row = await this.repository.findOneBy({ email: ILike(escapeLikePattern(email)) });
    return row ? toDomain(row) : null;
  }
}

/** `%` and `_` are wildcards in (I)LIKE, and `_` is valid in e-mails. */
export const escapeLikePattern = (value: string): string => value.replace(/[\\%_]/g, '\\$&');

const toDomain = (row: UserTypeormEntity): User =>
  User.restore({
    id: row.id,
    name: row.name,
    password: row.password,
    email: row.email,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  });
