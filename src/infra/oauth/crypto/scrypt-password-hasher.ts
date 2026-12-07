import { randomBytes, type ScryptOptions, scrypt, timingSafeEqual } from 'node:crypto';
import type { PasswordHasher } from '../../../application/shared/ports/password-hasher.js';

const KEY_LENGTH = 64;
/** OWASP Password Storage Cheat Sheet minimum for scrypt (~128 MiB per hash). */
const DEFAULT_PARAMS = { N: 2 ** 17, r: 8, p: 1 };

type ScryptParams = Required<Pick<ScryptOptions, 'N' | 'r' | 'p'>>;

export class ScryptPasswordHasher implements PasswordHasher {
  async hash(plain: string): Promise<string> {
    const { N, r, p } = DEFAULT_PARAMS;
    const salt = randomBytes(16);
    const key = await this.derive(plain, salt, KEY_LENGTH, DEFAULT_PARAMS);
    return ['scrypt', N, r, p, salt.toString('base64url'), key.toString('base64url')].join('$');
  }

  async verify(plain: string, hash: string): Promise<boolean> {
    const [algorithm, N, r, p, salt, expected] = hash.split('$');
    if (algorithm !== 'scrypt' || !salt || !expected) return false;

    const expectedKey = Buffer.from(expected, 'base64url');
    const params = { N: Number(N), r: Number(r), p: Number(p) };
    if (!Object.values(params).every(Number.isInteger) || expectedKey.length === 0) return false;

    const key = await this.derive(plain, Buffer.from(salt, 'base64url'), expectedKey.length, params);
    return timingSafeEqual(key, expectedKey);
  }

  private derive(
    plain: string,
    salt: Buffer,
    keyLength: number,
    params: ScryptParams,
  ): Promise<Buffer<ArrayBufferLike>> {
    return new Promise<Buffer>((resolve, reject) => {
      const options = { ...params, maxmem: 256 * params.N * params.r };
      scrypt(plain, salt, keyLength, options, (error, key) => (error ? reject(error) : resolve(key)));
    });
  }
}
