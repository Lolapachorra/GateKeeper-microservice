import type { AppError } from '../../shared/errors/app.error.js';
import { InvalidArgumentError } from '../../shared/errors/invalid-argument.error.js';
import { AccessTokenClaimsErrorCode } from '../errors/access-token-claims.error-codes.js';
import { AccessTokenClaims, type AccessTokenPayload } from './access-token-claims.vo.js';

const NOW = new Date('2026-06-01T12:00:00Z');
const NOW_SECONDS = NOW.getTime() / 1000;
const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const issueProps = (overrides: Partial<Parameters<typeof AccessTokenClaims.issue>[0]> = {}) => ({
  issuer: 'http://gatekeeper.test',
  subject: '1',
  clientId: 'spa',
  scope: ['read', 'write'],
  lifetimeSeconds: 900,
  ...overrides,
});

const payload = (overrides: Partial<AccessTokenPayload> = {}): AccessTokenPayload => ({
  iss: 'http://gatekeeper.test',
  sub: '1',
  client_id: 'spa',
  scope: 'read write',
  roles: [],
  iat: NOW_SECONDS,
  exp: NOW_SECONDS + 900,
  jti: 'jti-1',
  ...overrides,
});

describe('AccessTokenClaims', () => {
  describe('issue', () => {
    it('builds the wire payload from the token data', () => {
      const claims = AccessTokenClaims.issue(issueProps(), NOW);

      expect(claims.toJSON()).toEqual({
        iss: 'http://gatekeeper.test',
        sub: '1',
        client_id: 'spa',
        scope: 'read write',
        roles: [],
        iat: NOW_SECONDS,
        exp: NOW_SECONDS + 900,
        jti: expect.stringMatching(UUID_V7),
      });
    });

    it('carries the given roles, without duplicates', () => {
      const claims = AccessTokenClaims.issue(issueProps({ roles: ['admin', 'operator', 'admin'] }), NOW);
      expect(claims.roles).toEqual(['admin', 'operator']);
      expect(claims.toJSON().roles).toEqual(['admin', 'operator']);
    });

    it('carries the session as sid', () => {
      const claims = AccessTokenClaims.issue(issueProps({ sessionId: 'family-1' }), NOW);
      expect(claims.sessionId).toBe('family-1');
      expect(claims.toJSON().sid).toBe('family-1');
    });

    it('omits sid without a session', () => {
      const claims = AccessTokenClaims.issue(issueProps(), NOW);
      expect(claims.sessionId).toBeUndefined();
      expect(claims.toJSON()).not.toHaveProperty('sid');
    });

    it('gives every token its own jti', () => {
      expect(AccessTokenClaims.issue(issueProps(), NOW).jti).not.toBe(AccessTokenClaims.issue(issueProps(), NOW).jti);
    });

    it('does not keep a reference to the given scope', () => {
      const scope = ['read'];
      const claims = AccessTokenClaims.issue(issueProps({ scope }), NOW);
      scope.push('admin');
      expect(claims.scopes).toEqual(['read']);
    });

    it.each([0, -1, 1.5, Number.NaN])('rejects a lifetime of %s', (lifetimeSeconds) => {
      expect(() => AccessTokenClaims.issue(issueProps({ lifetimeSeconds }), NOW)).toThrow(InvalidArgumentError);
      try {
        AccessTokenClaims.issue(issueProps({ lifetimeSeconds }), NOW);
      } catch (error) {
        expect((error as AppError).toResponseBody().errorCode).toBe(
          AccessTokenClaimsErrorCode.INVALID_LIFETIME.toString(),
        );
      }
    });
  });

  describe('restore', () => {
    it('exposes the payload through domain names', () => {
      const claims = AccessTokenClaims.restore(payload());

      expect(claims.issuer).toBe('http://gatekeeper.test');
      expect(claims.subject).toBe('1');
      expect(claims.clientId).toBe('spa');
      expect(claims.scopes).toEqual(['read', 'write']);
      expect(claims.jti).toBe('jti-1');
      expect(claims.issuedAt).toEqual(NOW);
      expect(claims.expiresAt).toEqual(new Date(NOW.getTime() + 900_000));
    });

    it('does not keep a reference to the given payload', () => {
      const raw = payload();
      const claims = AccessTokenClaims.restore(raw);
      raw.scope = 'admin';
      expect(claims.toJSON().scope).toBe('read write');
    });

    it('reads an empty scope as no scopes', () => {
      expect(AccessTokenClaims.restore(payload({ scope: '' })).scopes).toEqual([]);
    });
  });

  describe('isExpired', () => {
    const claims = AccessTokenClaims.restore(payload());

    it('is false before exp', () => {
      expect(claims.isExpired(new Date(NOW.getTime() + 899_000))).toBe(false);
    });

    it('is true at exp and after', () => {
      expect(claims.isExpired(new Date(NOW.getTime() + 900_000))).toBe(true);
      expect(claims.isExpired(new Date(NOW.getTime() + 901_000))).toBe(true);
    });
  });

  describe('hasRole', () => {
    it('is true only for roles in the token', () => {
      const claims = AccessTokenClaims.restore(payload({ roles: ['admin'] }));
      expect(claims.hasRole('admin')).toBe(true);
      expect(claims.hasRole('operator')).toBe(false);
    });
  });

  describe('belongsTo', () => {
    it('matches only the client the token was issued to', () => {
      const claims = AccessTokenClaims.restore(payload());
      expect(claims.belongsTo('spa')).toBe(true);
      expect(claims.belongsTo('web')).toBe(false);
    });
  });

  describe('equals', () => {
    it('compares by value', () => {
      expect(AccessTokenClaims.restore(payload()).equals(AccessTokenClaims.restore(payload()))).toBe(true);
      expect(AccessTokenClaims.restore(payload()).equals(AccessTokenClaims.restore(payload({ jti: 'jti-2' })))).toBe(
        false,
      );
      expect(
        AccessTokenClaims.restore(payload({ roles: ['admin'] })).equals(AccessTokenClaims.restore(payload())),
      ).toBe(false);
      expect(AccessTokenClaims.restore(payload({ sid: 'a' })).equals(AccessTokenClaims.restore(payload()))).toBe(false);
    });
  });

  describe('toJSON', () => {
    it('returns a copy of the payload', () => {
      const claims = AccessTokenClaims.restore(payload());
      const json = claims.toJSON();
      json.sub = '2';
      json.roles.push('admin');
      expect(claims.subject).toBe('1');
      expect(claims.roles).toEqual([]);
    });
  });
});
