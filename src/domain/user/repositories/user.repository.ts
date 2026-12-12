import { User } from '../entities/user.entity.js';
import type { Email } from '../value-objects/email.vo.js';

export interface UserRepository {
  findById(userId: number): Promise<User | null>;
  findByEmail(email: Email): Promise<User | null>;
  add(user: User): Promise<User>;
}
