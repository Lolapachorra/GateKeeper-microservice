import { createHash, timingSafeEqual } from 'node:crypto';
import type { ClientSecretHasher } from '../../../application/oauth/ports/client-secret-hasher.js';
import { ScryptPasswordHasher } from './scrypt-password-hasher.js';

const PREFIX = 'sha256$';

const digest = (secret: string): Buffer => createHash('sha256').update(secret).digest();

/**
 * `sha256$<base64url digest>`. Only safe for high-entropy, server-generated
 * secrets. Clients registered before this format still have scrypt hashes;
 * those keep working (at scrypt's cost) until their secret is rotated.
 */
export class Sha256ClientSecretHasher implements ClientSecretHasher {
  private readonly legacy = new ScryptPasswordHasher();

  async hash(secret: string): Promise<string> {
    return PREFIX + digest(secret).toString('base64url');
  }

  async verify(secret: string, hash: string): Promise<boolean> {
    if (!hash.startsWith(PREFIX)) return this.legacy.verify(secret, hash);

    const expected = Buffer.from(hash.slice(PREFIX.length), 'base64url');
    const actual = digest(secret);
    return expected.length === actual.length && timingSafeEqual(actual, expected);
  }
}
