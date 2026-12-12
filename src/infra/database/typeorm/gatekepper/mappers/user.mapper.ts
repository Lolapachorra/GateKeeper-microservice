import { User } from '../../../../../domain/user/entities/user.entity.js';
import { Email } from '../../../../../domain/user/value-objects/email.vo.js';
import type { UserTypeormEntity } from '../entities/user-typeorm.entity.js';

export class UserMapper {
  static toDomain(row: UserTypeormEntity): User {
    return User.restore({
      id: row.id,
      name: row.name,
      password: row.password,
      email: Email.restore(row.email),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      deletedAt: row.deletedAt,
    });
  }

  static toPersistence(user: User) {
    return {
      id: user.id,
      name: user.name,
      password: user.password,
      email: user.email.value,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      deletedAt: user.deletedAt,
    };
  }
}
