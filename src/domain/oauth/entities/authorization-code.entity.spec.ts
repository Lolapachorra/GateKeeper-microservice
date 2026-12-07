import type { AppError } from '../../shared/errors/app.error.js';
import type { ErrorCode } from '../../shared/errors/error-code.js';
import { InvalidArgumentError } from '../../shared/errors/invalid-argument.error.js';
import { AuthorizationCodeErrorCode } from '../errors/authorization-code.error-codes.js';
import { AuthorizationCode, type AuthorizationCodeProps } from './authorization-code.entity.js';

const NOW = new Date('2026-06-01T12:00:00Z');
const IN_ONE_MINUTE = new Date(NOW.getTime() + 60_000);

const props = (overrides: Partial<AuthorizationCodeProps> = {}): AuthorizationCodeProps => ({
  codeHash: 'a'.repeat(64),
  clientId: 'spa',
  userId: 1,
  redirectUri: 'http://localhost:5173/callback',
  scope: ['read'],
  codeChallenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
  codeChallengeMethod: 'S256',
  expiresAt: IN_ONE_MINUTE,
  ...overrides,
});

const failure = (
  overrides: Partial<Omit<AuthorizationCodeProps, 'codeChallengeMethod'>> & {
    codeChallengeMethod?: string | undefined;
  },
) => {
  try {
    AuthorizationCode.create({ ...props(), ...overrides } as Parameters<typeof AuthorizationCode.create>[0], NOW);
  } catch (error) {
    return error as AppError;
  }
  throw new Error('create did not throw');
};

const expectInvalidArgument = (error: AppError, code: ErrorCode) => {
  expect(error).toBeInstanceOf(InvalidArgumentError);
  expect(error.getStatusCode()).toBe(400);
  expect(error.toResponseBody().errorCode).toBe(code.toString());
};

describe('AuthorizationCode', () => {
  describe('create', () => {
    it('creates a valid code', () => {
      const code = AuthorizationCode.create(props(), NOW);
      expect(code.codeHash).toBe('a'.repeat(64));
      expect(code.codeChallengeMethod).toBe('S256');
      expect(code.scope).toEqual(['read']);
    });

    it.each(['plain-code', 'A'.repeat(64), 'a'.repeat(63), ''])(
      'rejects a code hash that is not SHA-256 hex: %j',
      (codeHash) => {
        expectInvalidArgument(failure({ codeHash }), AuthorizationCodeErrorCode.INVALID_CODE_HASH);
      },
    );

    it('rejects an invalid redirect URI', () => {
      expectInvalidArgument(failure({ redirectUri: '/callback' }), AuthorizationCodeErrorCode.INVALID_REDIRECT_URI);
    });

    it.each(['plain', undefined, 's256'])('rejects code_challenge_method %j', (codeChallengeMethod) => {
      expectInvalidArgument(
        failure({ codeChallengeMethod }),
        AuthorizationCodeErrorCode.UNSUPPORTED_CODE_CHALLENGE_METHOD,
      );
    });

    it.each(['', 'short', `${'a'.repeat(42)}=`, 'a'.repeat(44)])('rejects code_challenge %j', (codeChallenge) => {
      expectInvalidArgument(failure({ codeChallenge }), AuthorizationCodeErrorCode.INVALID_CODE_CHALLENGE);
    });

    it.each([NOW, new Date(NOW.getTime() - 1)])('rejects a code that is already expired (%s)', (expiresAt) => {
      expectInvalidArgument(failure({ expiresAt }), AuthorizationCodeErrorCode.ALREADY_EXPIRED);
    });

    it('copies the scope, so changing the input later does not affect the code', () => {
      const scope = ['read'];
      const code = AuthorizationCode.create(props({ scope }), NOW);
      scope.push('admin');
      expect(code.scope).toEqual(['read']);
    });
  });

  describe('restore', () => {
    it('does not validate: stored codes are trusted', () => {
      expect(() => AuthorizationCode.restore(props({ expiresAt: new Date(0) }))).not.toThrow();
    });
  });

  describe('isExpired', () => {
    const code = AuthorizationCode.restore(props());

    it('is false before expiresAt', () => {
      expect(code.isExpired(NOW)).toBe(false);
    });

    it('is true at and after expiresAt', () => {
      expect(code.isExpired(IN_ONE_MINUTE)).toBe(true);
      expect(code.isExpired(new Date(IN_ONE_MINUTE.getTime() + 1))).toBe(true);
    });
  });

  describe('toJSON', () => {
    it('never exposes the code hash or the PKCE challenge', () => {
      const json = JSON.stringify(AuthorizationCode.restore(props()));
      expect(json).not.toContain('a'.repeat(64));
      expect(json).not.toContain('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
    });
  });
});
