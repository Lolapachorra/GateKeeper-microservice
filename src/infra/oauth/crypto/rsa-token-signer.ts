import {
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  type KeyObject,
  sign,
  verify,
} from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Logger } from '@nestjs/common';
import type { TokenSigner } from '../../../application/oauth/ports/token-signer.js';
import {
  AccessTokenClaims,
  type AccessTokenPayload,
} from '../../../domain/oauth/value-objects/access-token-claims.vo.js';

export type RsaTokenSignerOptions = {
  issuer: string;
  /** RSA private key in PEM format. */
  privateKeyPem?: string;
  /** Generate a throwaway key when none is configured (development only). */
  allowEphemeralKey?: boolean;
};

export const readPrivateKeyFile = (file: string | undefined): string | undefined => {
  if (!file) return undefined;
  const fullPath = resolve(file);
  try {
    return readFileSync(fullPath, 'utf8');
  } catch (error) {
    throw new Error(`Cannot read OAUTH_PRIVATE_KEY_FILE at ${fullPath}: ${(error as Error).message}`);
  }
};

const encodeJson = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');

const decodeJson = (part: string): unknown => {
  try {
    return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
};

/** Tokens issued before the `roles` claim existed have none. */
type ReceivedPayload = Omit<AccessTokenPayload, 'roles'> & { roles?: string[] };

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

const isPayload = (value: unknown): value is ReceivedPayload => {
  if (typeof value !== 'object' || value === null) return false;
  const c = value as Record<string, unknown>;
  return (
    (c.roles === undefined || isStringArray(c.roles)) &&
    (c.sid === undefined || typeof c.sid === 'string') &&
    typeof c.iss === 'string' &&
    typeof c.sub === 'string' &&
    typeof c.client_id === 'string' &&
    typeof c.scope === 'string' &&
    typeof c.jti === 'string' &&
    typeof c.iat === 'number' &&
    typeof c.exp === 'number'
  );
};

/**
 * Signs and verifies RS256 access tokens (RFC 9068) with `node:crypto`.
 * The public key is not published: resource servers validate tokens through
 * /oauth/introspect.
 */
export class RsaTokenSigner implements TokenSigner {
  private readonly privateKey: KeyObject;
  private readonly publicKey: KeyObject;
  readonly kid: string;

  constructor(private readonly options: RsaTokenSignerOptions) {
    this.privateKey = RsaTokenSigner.loadPrivateKey(options);
    this.publicKey = createPublicKey(this.privateKey);

    const { n, e } = this.publicKey.export({ format: 'jwk' });
    // RFC 7638 thumbprint: required members in lexicographic order.
    this.kid = createHash('sha256')
      .update(JSON.stringify({ e, kty: 'RSA', n }))
      .digest('base64url');
  }

  sign(claims: AccessTokenClaims): string {
    const signingInput = `${encodeJson({ alg: 'RS256', typ: 'at+jwt', kid: this.kid })}.${encodeJson(claims.toJSON())}`;
    const signature = sign('sha256', Buffer.from(signingInput), this.privateKey).toString('base64url');
    return `${signingInput}.${signature}`;
  }

  verify(token: string): AccessTokenClaims | null {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [encodedHeader, encodedPayload, encodedSignature] = parts as [string, string, string];

    const header = decodeJson(encodedHeader) as Record<string, unknown> | null;
    if (header?.alg !== 'RS256' || header.kid !== this.kid) return null;

    const validSignature = verify(
      'sha256',
      Buffer.from(`${encodedHeader}.${encodedPayload}`),
      this.publicKey,
      Buffer.from(encodedSignature, 'base64url'),
    );
    if (!validSignature) return null;

    const payload = decodeJson(encodedPayload);
    if (!isPayload(payload)) return null;

    const claims = AccessTokenClaims.restore({ ...payload, roles: payload.roles ?? [] });
    if (claims.issuer !== this.options.issuer || claims.isExpired()) return null;

    return claims;
  }

  private static loadPrivateKey(options: RsaTokenSignerOptions): KeyObject {
    if (options.privateKeyPem) {
      const key = createPrivateKey(options.privateKeyPem);
      if (key.asymmetricKeyType !== 'rsa') {
        throw new Error('OAUTH_PRIVATE_KEY_FILE must contain an RSA private key.');
      }
      return key;
    }

    if (!options.allowEphemeralKey) {
      throw new Error('OAUTH_PRIVATE_KEY_FILE is not set: it is required to sign access tokens.');
    }

    Logger.warn(
      'OAUTH_PRIVATE_KEY_FILE is not set: using a temporary key. Tokens become invalid on restart.',
      'RsaTokenSigner',
    );
    return generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
  }
}
