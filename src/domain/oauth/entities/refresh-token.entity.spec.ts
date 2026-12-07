import type { AppError } from '../../shared/errors/app.error.js';
import { InvalidArgumentError } from '../../shared/errors/invalid-argument.error.js';
import { RefreshTokenErrorCode } from '../errors/refresh-token.error-codes.js';
import { RefreshToken, type RefreshTokenProps } from './refresh-token.entity.js';

const NOW = new Date('2026-06-01T12:00:00Z');
const IN_ONE_DAY = new Date(NOW.getTime() + 86_400_000);
const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const input = (overrides: Partial<Parameters<typeof RefreshToken.create>[0]> = {}) => ({
  tokenHash: 'b'.repeat(64),
  clientId: 'web',
  userId: 1,
  scope: ['read'],
  expiresAt: IN_ONE_DAY,
  ...overrides,
});

const stored = (overrides: Partial<RefreshTokenProps> = {}): RefreshTokenProps => ({
  id: 'id-1',
  tokenHash: 'b'.repeat(64),
  familyId: 'family-1',
  clientId: 'web',
  userId: 1,
  scope: ['read'],
  expiresAt: IN_ONE_DAY,
  revokedAt: null,
  createdAt: NOW,
  ...overrides,
});

const failure = (overrides: Partial<Parameters<typeof RefreshToken.create>[0]>) => {
  try {
    RefreshToken.create(input(overrides), NOW);
  } catch (error) {
    return error as AppError;
  }
  throw new Error('create did not throw');
};

describe('RefreshToken', () => {
  describe('create', () => {
    it('creates an active token with a UUIDv7 id', () => {
      const token = RefreshToken.create(input(), NOW);
      expect(token.id).toMatch(UUID_V7);
      expect(token.revokedAt).toBeNull();
      expect(token.createdAt).toEqual(NOW);
      expect(token.isActive(NOW)).toBe(true);
    });

    it('starts a new family when none is given (a new login)', () => {
      const a = RefreshToken.create(input(), NOW);
      const b = RefreshToken.create(input(), NOW);
      expect(a.familyId).toMatch(UUID_V7);
      expect(a.familyId).not.toBe(b.familyId);
    });

    it('joins the given family (a rotation)', () => {
      expect(RefreshToken.create(input({ familyId: 'family-1' }), NOW).familyId).toBe('family-1');
    });

    it.each(['plain-token', 'B'.repeat(64), ''])('rejects a token hash that is not SHA-256 hex: %j', (tokenHash) => {
      const error = failure({ tokenHash });
      expect(error).toBeInstanceOf(InvalidArgumentError);
      expect(error.toResponseBody().errorCode).toBe(RefreshTokenErrorCode.INVALID_TOKEN_HASH.toString());
    });

    it('rejects a token that is already expired', () => {
      const error = failure({ expiresAt: NOW });
      expect(error).toBeInstanceOf(InvalidArgumentError);
      expect(error.toResponseBody().errorCode).toBe(RefreshTokenErrorCode.ALREADY_EXPIRED.toString());
    });

    it('copies the scope, so changing the input later does not affect the token', () => {
      const scope = ['read'];
      const token = RefreshToken.create(input({ scope }), NOW);
      scope.push('admin');
      expect(token.scope).toEqual(['read']);
    });
  });

  describe('restore', () => {
    it('does not validate: stored tokens are trusted', () => {
      expect(() => RefreshToken.restore(stored({ expiresAt: new Date(0) }))).not.toThrow();
    });
  });

  describe('state', () => {
    it('is active when neither revoked nor expired', () => {
      const token = RefreshToken.restore(stored());
      expect(token.isRevoked).toBe(false);
      expect(token.isExpired(NOW)).toBe(false);
      expect(token.isActive(NOW)).toBe(true);
    });

    it('is inactive once revoked', () => {
      const token = RefreshToken.restore(stored({ revokedAt: NOW }));
      expect(token.isRevoked).toBe(true);
      expect(token.isActive(NOW)).toBe(false);
    });

    it('is inactive once expired', () => {
      const token = RefreshToken.restore(stored());
      expect(token.isExpired(IN_ONE_DAY)).toBe(true);
      expect(token.isActive(IN_ONE_DAY)).toBe(false);
    });
  });

  describe('belongsTo', () => {
    const token = RefreshToken.restore(stored());

    it('is true for the client it was issued to', () => {
      expect(token.belongsTo('web')).toBe(true);
    });

    it('is false for any other client', () => {
      expect(token.belongsTo('spa')).toBe(false);
    });
  });

  describe('toJSON', () => {
    it('never exposes the token hash', () => {
      const json = JSON.stringify(RefreshToken.restore(stored()));
      expect(json).not.toContain('b'.repeat(64));
      expect(json).toContain('family-1');
    });
  });
});
