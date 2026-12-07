import { User } from '../entities/user.entity.js';

/** Soft-deleted users are never returned: to callers they do not exist. */
export interface UserRepository {
  findById(userId: number): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
}
