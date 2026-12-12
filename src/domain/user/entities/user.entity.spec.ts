import type { AppError } from '../../shared/errors/app.error.js';
import type { ErrorCode } from '../../shared/errors/error-code.js';
import { InvalidArgumentError } from '../../shared/errors/invalid-argument.error.js';
import { UserErrorCode } from '../errors/user.error-codes.js';
import { Email } from '../value-objects/email.vo.js';
import { User, type UserProps } from './user.entity.js';

const HASH = 'scrypt$hash-value';

const input = (overrides: Partial<UserProps> = {}) => ({
  name: 'Ada Lovelace',
  email: Email.create('ada@example.com'),
  password: HASH,
  ...overrides,
});

const stored = (overrides: Partial<UserProps> = {}): UserProps => ({
  id: 1,
  ...input(),
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  deletedAt: null,
  ...overrides,
});

const expectInvalidArgument = (overrides: Partial<UserProps>, code: ErrorCode) => {
  let error: AppError | undefined;
  try {
    User.create(input(overrides));
  } catch (e) {
    error = e as AppError;
  }
  expect(error).toBeInstanceOf(InvalidArgumentError);
  expect(error?.toResponseBody().errorCode).toBe(code.toString());
};

describe('User', () => {
  describe('create', () => {
    it('creates an active user without an id (the database assigns it)', () => {
      const user = User.create(input());
      expect(user.id).toBeUndefined();
      expect(user.isDeleted).toBe(false);
      expect(user.createdAt).toEqual(user.updatedAt);
    });

    it.each(['', '   '])('rejects an empty name: %j', (name) => {
      expectInvalidArgument({ name }, UserErrorCode.NAME_REQUIRED);
    });

    it('rejects a name longer than 255 characters', () => {
      expectInvalidArgument({ name: 'n'.repeat(256) }, UserErrorCode.NAME_TOO_LONG);
    });

    it('accepts a name of exactly 255 characters', () => {
      expect(() => User.create(input({ name: 'n'.repeat(255) }))).not.toThrow();
    });

    it('rejects an empty password hash', () => {
      expectInvalidArgument({ password: '' }, UserErrorCode.PASSWORD_REQUIRED);
    });
  });

  describe('restore', () => {
    it('keeps every value as stored', () => {
      const user = User.restore(stored());
      expect(user.id).toBe(1);
      expect(user.email.value).toBe('ada@example.com');
      expect(user.password).toBe(HASH);
    });
  });

  describe('isDeleted', () => {
    it('is true when the user was soft-deleted', () => {
      expect(User.restore(stored({ deletedAt: new Date() })).isDeleted).toBe(true);
    });
  });

  describe('toJSON', () => {
    it('never exposes the password hash', () => {
      const user = User.restore(stored());
      expect(user.toJSON()).not.toHaveProperty('password');
      expect(JSON.stringify(user)).not.toContain(HASH);
    });
  });
});
