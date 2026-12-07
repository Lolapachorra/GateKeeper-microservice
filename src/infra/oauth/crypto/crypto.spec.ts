import {
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  randomBytes,
  scryptSync,
  sign,
  verify,
} from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  AccessTokenClaims,
  type AccessTokenPayload,
} from '../../../domain/oauth/value-objects/access-token-claims.vo.js';
import { RsaTokenSigner, readPrivateKeyFile } from './rsa-token-signer.js';
import { ScryptPasswordHasher } from './scrypt-password-hasher.js';
import { Sha256ClientSecretHasher } from './sha256-client-secret-hasher.js';

describe('readPrivateKeyFile', () => {
  it('returns undefined when no file is configured', () => {
    expect(readPrivateKeyFile(undefined)).toBeUndefined();
  });

  it('reads a PEM file usable by the signer', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'gatekeeper-')), 'key.pem');
    const pem = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' });
    writeFileSync(file, pem);

    const signer = new RsaTokenSigner({ issuer: 'http://x', privateKeyPem: readPrivateKeyFile(file) });
    const now = Math.floor(Date.now() / 1000);
    const payload = {
      iss: 'http://x',
      sub: '1',
      client_id: 'c',
      scope: '',
      roles: [],
      iat: now,
      exp: now + 60,
      jti: 'j',
    };
    expect(signer.verify(signer.sign(AccessTokenClaims.restore(payload)))?.toJSON()).toEqual(payload);
  });

  it('fails with the path when the file is missing', () => {
    expect(() => readPrivateKeyFile('./does-not-exist.pem')).toThrow(/does-not-exist\.pem/);
  });
});

describe('RsaTokenSigner', () => {
  const issuer = 'http://gatekeeper.test';
  const pem = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' });
  const signer = new RsaTokenSigner({ issuer, privateKeyPem: pem.toString() });

  const payload = (overrides: Partial<AccessTokenPayload> = {}): AccessTokenPayload => {
    const now = Math.floor(Date.now() / 1000);
    return {
      iss: issuer,
      sub: '1',
      client_id: 'spa',
      scope: 'read',
      roles: ['admin'],
      iat: now,
      exp: now + 60,
      jti: 'id',
      ...overrides,
    };
  };
  const claims = (overrides: Partial<AccessTokenPayload> = {}) => AccessTokenClaims.restore(payload(overrides));

  it('round-trips claims', () => {
    const original = claims();
    expect(signer.verify(signer.sign(original))?.equals(original)).toBe(true);
  });

  it('reads tokens issued before the roles claim as having no roles', () => {
    const { roles: _roles, ...legacy } = payload();
    const [header] = signer.sign(claims()).split('.');
    const signingInput = `${header}.${Buffer.from(JSON.stringify(legacy)).toString('base64url')}`;
    const signature = sign('sha256', Buffer.from(signingInput), createPrivateKey(pem)).toString('base64url');

    expect(signer.verify(`${signingInput}.${signature}`)?.roles).toEqual([]);
  });

  it('round-trips the sid claim', () => {
    expect(signer.verify(signer.sign(claims({ sid: 'family-1' })))?.sessionId).toBe('family-1');
  });

  it('rejects a sid that is not a string', () => {
    const [header] = signer.sign(claims()).split('.');
    const signingInput = `${header}.${Buffer.from(JSON.stringify({ ...payload(), sid: 42 })).toString('base64url')}`;
    const signature = sign('sha256', Buffer.from(signingInput), createPrivateKey(pem)).toString('base64url');

    expect(signer.verify(`${signingInput}.${signature}`)).toBeNull();
  });

  it('rejects roles that are not a list of strings', () => {
    const [header] = signer.sign(claims()).split('.');
    const signingInput = `${header}.${Buffer.from(JSON.stringify({ ...payload(), roles: 'admin' })).toString('base64url')}`;
    const signature = sign('sha256', Buffer.from(signingInput), createPrivateKey(pem)).toString('base64url');

    expect(signer.verify(`${signingInput}.${signature}`)).toBeNull();
  });

  it('produces a standard RS256 JWT', () => {
    const token = signer.sign(claims());
    const [header, payload, signature] = token.split('.') as [string, string, string];

    expect(JSON.parse(Buffer.from(header, 'base64url').toString())).toEqual({
      alg: 'RS256',
      typ: 'at+jwt',
      kid: signer.kid,
    });
    const key = createPublicKey(pem);
    expect(verify('sha256', Buffer.from(`${header}.${payload}`), key, Buffer.from(signature, 'base64url'))).toBe(true);
  });

  it('rejects a tampered payload', () => {
    const [header, , signature] = signer.sign(claims()).split('.');
    const forged = Buffer.from(JSON.stringify(payload({ scope: 'admin' }))).toString('base64url');
    expect(signer.verify(`${header}.${forged}.${signature}`)).toBeNull();
  });

  it('rejects expired tokens and other issuers', () => {
    expect(signer.verify(signer.sign(claims({ exp: Math.floor(Date.now() / 1000) - 1 })))).toBeNull();
    expect(signer.verify(signer.sign(claims({ iss: 'http://other' })))).toBeNull();
  });

  it('rejects tokens signed by another key or with alg none', () => {
    const other = new RsaTokenSigner({ issuer, allowEphemeralKey: true });
    expect(signer.verify(other.sign(claims()))).toBeNull();

    const none = Buffer.from(JSON.stringify({ alg: 'none', kid: signer.kid })).toString('base64url');
    const encoded = Buffer.from(JSON.stringify(payload())).toString('base64url');
    expect(signer.verify(`${none}.${encoded}.`)).toBeNull();
    expect(signer.verify('not-a-jwt')).toBeNull();
  });

  it('refuses to start without a key unless ephemeral keys are allowed', () => {
    expect(() => new RsaTokenSigner({ issuer })).toThrow(/OAUTH_PRIVATE_KEY/);
  });
});

describe('ScryptPasswordHasher', () => {
  const hasher = new ScryptPasswordHasher();

  it('verifies the right password only', async () => {
    const hash = await hasher.hash('s3cret');
    expect(hash).toMatch(/^scrypt\$131072\$8\$1\$/);
    expect(await hasher.verify('s3cret', hash)).toBe(true);
    expect(await hasher.verify('wrong', hash)).toBe(false);
  });

  it('still verifies hashes made with the previous cost', async () => {
    const salt = randomBytes(16);
    const key = scryptSync('s3cret', salt, 64, { N: 16384, r: 8, p: 1 });
    const legacy = ['scrypt', 16384, 8, 1, salt.toString('base64url'), key.toString('base64url')].join('$');

    expect(await hasher.verify('s3cret', legacy)).toBe(true);
    expect(await hasher.verify('wrong', legacy)).toBe(false);
  });

  it('salts every hash', async () => {
    expect(await hasher.hash('same')).not.toBe(await hasher.hash('same'));
  });

  it('returns false for malformed hashes', async () => {
    expect(await hasher.verify('x', 'plain-text')).toBe(false);
    expect(await hasher.verify('x', 'scrypt$a$b$c$d$e')).toBe(false);
  });
});

describe('Sha256ClientSecretHasher', () => {
  const hasher = new Sha256ClientSecretHasher();

  it('verifies the right secret only', async () => {
    const hash = await hasher.hash('s3cret');
    expect(hash).toMatch(/^sha256\$[A-Za-z0-9_-]{43}$/);
    expect(await hasher.verify('s3cret', hash)).toBe(true);
    expect(await hasher.verify('wrong', hash)).toBe(false);
  });

  it('still verifies secrets hashed with scrypt', async () => {
    const legacy = await new ScryptPasswordHasher().hash('s3cret');
    expect(await hasher.verify('s3cret', legacy)).toBe(true);
    expect(await hasher.verify('wrong', legacy)).toBe(false);
  });

  it('returns false for malformed hashes', async () => {
    expect(await hasher.verify('x', 'sha256$')).toBe(false);
    expect(await hasher.verify('x', 'sha256$short')).toBe(false);
    expect(await hasher.verify('x', 'plain-text')).toBe(false);
  });
});
