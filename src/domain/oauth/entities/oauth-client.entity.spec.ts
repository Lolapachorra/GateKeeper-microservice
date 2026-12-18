import type { AppError } from '../../shared/errors/app.error.js';
import { BusinessError } from '../../shared/errors/business.error.js';
import type { ErrorCode } from '../../shared/errors/error-code.js';
import { InvalidArgumentError } from '../../shared/errors/invalid-argument.error.js';
import { GrantType } from '../enums/grant-type.js';
import { OAuthError } from '../errors/oauth.error.js';
import { OAuthClientErrorCode } from '../errors/oauth-client.error-codes.js';
import { ClientBranding } from '../value-objects/client-branding.vo.js';
import { OAuthClient, type OAuthClientProps } from './oauth-client.entity.js';

const props = (overrides: Partial<OAuthClientProps> = {}): OAuthClientProps => ({
  id: 'id-1',
  clientId: 'web',
  clientSecretHash: 'hash',
  name: 'Web',
  redirectUris: ['http://localhost:5173/callback'],
  grantTypes: [GrantType.AUTHORIZATION_CODE, GrantType.REFRESH_TOKEN],
  scopes: ['read', 'write'],
  createdAt: new Date('2026-01-01T00:00:00Z'),
  ...overrides,
});

describe('OAuthClient', () => {
  describe('create', () => {
    it('sets createdAt to now', () => {
      const before = Date.now();
      const { id, createdAt, ...input } = props();
      const client = OAuthClient.create(input);
      expect(client.createdAt.getTime()).toBeGreaterThanOrEqual(before);
      expect(client.createdAt.getTime()).toBeLessThanOrEqual(Date.now());
    });

    it('generates a new UUIDv7 for every client', () => {
      const { id, createdAt, ...input } = props();
      const a = OAuthClient.create(input);
      const b = OAuthClient.create(input);
      expect(a.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      expect(a.id).not.toBe(b.id);
    });

    it('embeds the creation time in the id, so ids sort by creation', () => {
      const before = Date.now();
      const { id, createdAt, ...input } = props();
      const client = OAuthClient.create(input);
      // UUIDv7: the first 48 bits are the Unix time in milliseconds.
      const millis = Number.parseInt(client.id.replace(/-/g, '').slice(0, 12), 16);
      expect(millis).toBeGreaterThanOrEqual(before);
      expect(millis).toBeLessThanOrEqual(Date.now());
    });
  });

  describe('create rules', () => {
    const input = (overrides: Partial<OAuthClientProps> = {}) => {
      const { id, createdAt, ...rest } = props(overrides);
      return rest;
    };

    /** Runs create and returns what it threw. */
    const failure = (overrides: Partial<OAuthClientProps>) => {
      try {
        OAuthClient.create(input(overrides));
      } catch (error) {
        return error as AppError;
      }
      throw new Error('create did not throw');
    };

    const expectInvalidArgument = (overrides: Partial<OAuthClientProps>, code: ErrorCode) => {
      const error = failure(overrides);
      expect(error).toBeInstanceOf(InvalidArgumentError);
      expect(error.getStatusCode()).toBe(400);
      expect(error.toResponseBody().errorCode).toBe(code.toString());
    };

    const expectBusinessError = (overrides: Partial<OAuthClientProps>, code: ErrorCode) => {
      const error = failure(overrides);
      expect(error).toBeInstanceOf(BusinessError);
      expect(error.getStatusCode()).toBe(422);
      expect(error.toResponseBody().errorCode).toBe(code.toString());
    };

    it.each([
      ['a confidential web app', {}],
      ['a public SPA', { clientSecretHash: null }],
      [
        'a service using client_credentials',
        { grantTypes: [GrantType.CLIENT_CREDENTIALS], redirectUris: [] as string[] },
      ],
      ['authorization_code without refresh_token', { grantTypes: [GrantType.AUTHORIZATION_CODE] }],
      ['a client_id of exactly 100 characters', { clientId: 'c'.repeat(100) }],
      ['a name of exactly 255 characters', { name: 'n'.repeat(255) }],
      ['a custom-scheme redirect URI (mobile)', { redirectUris: ['com.example.app:/callback'] }],
    ])('accepts %s', (_label, overrides: Partial<OAuthClientProps>) => {
      expect(() => OAuthClient.create(input(overrides))).not.toThrow();
    });

    describe('malformed input (InvalidArgumentError)', () => {
      it.each(['', '   '])('rejects an empty client_id: %j', (clientId) => {
        expectInvalidArgument({ clientId }, OAuthClientErrorCode.CLIENT_ID_REQUIRED);
      });

      it('rejects a client_id longer than 100 characters', () => {
        expectInvalidArgument({ clientId: 'c'.repeat(101) }, OAuthClientErrorCode.CLIENT_ID_TOO_LONG);
      });

      it('rejects a client_id made only of digits (it could equal a user id)', () => {
        expectInvalidArgument({ clientId: '42' }, OAuthClientErrorCode.CLIENT_ID_NUMERIC);
      });

      it.each(['', '   '])('rejects an empty name: %j', (name) => {
        expectInvalidArgument({ name }, OAuthClientErrorCode.NAME_REQUIRED);
      });

      it('rejects a name longer than 255 characters', () => {
        expectInvalidArgument({ name: 'n'.repeat(256) }, OAuthClientErrorCode.NAME_TOO_LONG);
      });

      it.each(['not a url', '/callback', 'http://localhost:5173/callback#section'])(
        'rejects the redirect URI %j',
        (uri) => {
          expectInvalidArgument(
            { redirectUris: ['http://localhost:5173/callback', uri] },
            OAuthClientErrorCode.INVALID_REDIRECT_URI,
          );
        },
      );

      it('names the bad redirect URI in the message', () => {
        expect(failure({ redirectUris: ['nope'] }).message).toContain('"nope"');
      });
    });

    describe('rule violations (BusinessError)', () => {
      it('rejects a client without grant types', () => {
        expectBusinessError({ grantTypes: [] }, OAuthClientErrorCode.GRANT_TYPE_REQUIRED);
      });

      it('rejects authorization_code without a redirect URI', () => {
        expectBusinessError({ redirectUris: [] }, OAuthClientErrorCode.REDIRECT_URI_REQUIRED);
      });

      it('rejects a public client using client_credentials', () => {
        expectBusinessError(
          { clientSecretHash: null, grantTypes: [GrantType.CLIENT_CREDENTIALS] },
          OAuthClientErrorCode.PUBLIC_CLIENT_CREDENTIALS,
        );
      });

      it.each([[[GrantType.REFRESH_TOKEN]], [[GrantType.CLIENT_CREDENTIALS, GrantType.REFRESH_TOKEN]]])(
        'rejects refresh_token without authorization_code: %j',
        (grantTypes) => {
          expectBusinessError({ grantTypes }, OAuthClientErrorCode.REFRESH_TOKEN_WITHOUT_AUTHORIZATION_CODE);
        },
      );
    });

    it('checks the input format before the rules', () => {
      // Both an empty client_id (format) and no grant types (rule): format wins.
      expectInvalidArgument({ clientId: '', grantTypes: [] }, OAuthClientErrorCode.CLIENT_ID_REQUIRED);
    });

    it('does not validate on restore: stored clients are trusted', () => {
      expect(() => OAuthClient.restore(props({ grantTypes: [], redirectUris: [] }))).not.toThrow();
    });
  });

  describe('restore', () => {
    it('keeps every value as stored', () => {
      const client = OAuthClient.restore(props());
      expect(client.id).toBe('id-1');
      expect(client.clientId).toBe('web');
      expect(client.clientSecretHash).toBe('hash');
      expect(client.name).toBe('Web');
      expect(client.redirectUris).toEqual(['http://localhost:5173/callback']);
      expect(client.grantTypes).toEqual(['authorization_code', 'refresh_token']);
      expect(client.scopes).toEqual(['read', 'write']);
      expect(client.createdAt).toEqual(new Date('2026-01-01T00:00:00Z'));
    });

    it('copies the input arrays, so changing them later does not affect the client', () => {
      const scopes = ['read', 'write'];
      const redirectUris = ['http://localhost:5173/callback'];
      const grantTypes: GrantType[] = [GrantType.AUTHORIZATION_CODE, GrantType.REFRESH_TOKEN];
      const client = OAuthClient.restore(props({ scopes, redirectUris, grantTypes }));
      scopes.push('admin');
      redirectUris.push('http://evil.example/cb');
      grantTypes.push(GrantType.CLIENT_CREDENTIALS);
      expect(client.scopes).toEqual(['read', 'write']);
      expect(client.redirectUris).toEqual(['http://localhost:5173/callback']);
      expect(client.grantTypes).toEqual(['authorization_code', 'refresh_token']);
    });
  });

  describe('isConfidential', () => {
    it('is true when the client has a secret', () => {
      expect(OAuthClient.restore(props()).isConfidential).toBe(true);
    });

    it('is false for a public client', () => {
      expect(OAuthClient.restore(props({ clientSecretHash: null })).isConfidential).toBe(false);
    });
  });

  describe('allowsGrant', () => {
    const client = OAuthClient.restore(props());

    it('allows a registered grant', () => {
      expect(client.allowsGrant(GrantType.AUTHORIZATION_CODE)).toBe(true);
    });

    it('rejects a grant the client was not registered for', () => {
      expect(client.allowsGrant(GrantType.CLIENT_CREDENTIALS)).toBe(false);
    });
  });

  describe('allowsRedirectUri', () => {
    const client = OAuthClient.restore(props());

    it('allows an exact match', () => {
      expect(client.allowsRedirectUri('http://localhost:5173/callback')).toBe(true);
    });

    it.each([
      'http://localhost:5173/callback/',
      'http://localhost:5173/callback?x=1',
      'http://localhost:5173/CALLBACK',
      'http://localhost:5174/callback',
      'https://localhost:5173/callback',
    ])('rejects a near match: %s', (uri) => {
      expect(client.allowsRedirectUri(uri)).toBe(false);
    });
  });

  describe('resolveScope', () => {
    const client = OAuthClient.restore(props());

    it('grants every registered scope when none is requested', () => {
      expect(client.resolveScope(undefined)).toEqual(['read', 'write']);
    });

    it('returns a new array, so changing the granted scope does not change the client', () => {
      const granted = client.resolveScope(undefined);
      granted.push('admin');
      granted.sort().reverse();
      expect(client.scopes).toEqual(['read', 'write']);
      expect(client.resolveScope(undefined)).toEqual(['read', 'write']);
      expect(() => client.resolveScope('admin')).toThrow(OAuthError);
    });

    it('grants a subset of the registered scopes', () => {
      expect(client.resolveScope('read')).toEqual(['read']);
    });

    it('de-duplicates the requested scopes', () => {
      expect(client.resolveScope('read read')).toEqual(['read']);
    });

    it('grants nothing for an empty string', () => {
      expect(client.resolveScope('')).toEqual([]);
    });

    it('fails with invalid_scope for a scope the client does not own', () => {
      const error = (() => {
        try {
          client.resolveScope('read admin');
        } catch (e) {
          return e;
        }
      })();
      expect(error).toBeInstanceOf(OAuthError);
      expect((error as OAuthError).code).toBe('invalid_scope');
      expect((error as OAuthError).message).toContain('admin');
    });
  });

  describe('toJSON', () => {
    it('never exposes the secret hash', () => {
      const json = OAuthClient.restore(props()).toJSON();
      expect(json).not.toHaveProperty('clientSecretHash');
      expect(JSON.stringify(OAuthClient.restore(props()))).not.toContain('hash');
    });

    it('exposes the public fields', () => {
      expect(OAuthClient.restore(props()).toJSON()).toEqual({
        id: 'id-1',
        clientId: 'web',
        name: 'Web',
        redirectUris: ['http://localhost:5173/callback'],
        grantTypes: ['authorization_code', 'refresh_token'],
        scopes: ['read', 'write'],
        branding: ClientBranding.empty().toJSON(),
        createdAt: new Date('2026-01-01T00:00:00Z'),
      });
    });
  });
});

describe('OAuthClient branding', () => {
  const restore = (overrides: Partial<OAuthClientProps> = {}) =>
    OAuthClient.restore({
      id: 'id-1',
      clientId: 'web',
      clientSecretHash: null,
      name: 'Web',
      redirectUris: ['http://localhost:5173/callback'],
      grantTypes: [GrantType.AUTHORIZATION_CODE],
      scopes: [],
      createdAt: new Date('2026-01-01T00:00:00Z'),
      ...overrides,
    });

  it('has no branding when none is given', () => {
    expect(restore().branding.toJSON()).toEqual({ logoUrl: null, primaryColor: null, backgroundColor: null });
  });

  it('returns a new client with the new branding, keeping everything else', () => {
    const client = restore();
    const branded = client.withBranding(ClientBranding.empty().with({ primaryColor: '#3b82f6' }));

    expect(branded.branding.primaryColor).toBe('#3b82f6');
    expect(client.branding.primaryColor).toBeNull();
    expect({ ...branded.toJSON(), branding: undefined }).toEqual({ ...client.toJSON(), branding: undefined });
  });

  it('serializes the branding', () => {
    expect(restore().toJSON().branding).toEqual(ClientBranding.empty().toJSON());
  });
});
