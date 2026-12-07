import { randomUUIDv7 } from 'node:crypto';
import { InvalidArgumentError } from '../../shared/errors/invalid-argument.error.js';
import type { Serializable } from '../../shared/interfaces/serializable.js';
import { RefreshTokenErrorCode as Code } from '../errors/refresh-token.error-codes.js';

const SHA256_HEX = /^[0-9a-f]{64}$/;

export type RefreshTokenProps = {
  id: string;
  tokenHash: string;
  familyId: string;
  clientId: string;
  userId: number;
  scope: readonly string[];
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
};

type CreateProps = Omit<RefreshTokenProps, 'id' | 'familyId' | 'revokedAt' | 'createdAt'> & {
  familyId?: string;
};

/**
 * A refresh token is immutable here. Revoking one is a repository operation
 * (`revokeIfActive`, `revokeFamily`): it must be an atomic conditional UPDATE,
 * which is what detects two requests rotating the same token at once.
 */
export class RefreshToken implements Serializable {
  private readonly _id: string;
  private readonly _tokenHash: string;
  private readonly _familyId: string;
  private readonly _clientId: string;
  private readonly _userId: number;
  private readonly _scope: readonly string[];
  private readonly _expiresAt: Date;
  private readonly _revokedAt: Date | null;
  private readonly _createdAt: Date;

  private constructor(props: RefreshTokenProps) {
    this._id = props.id;
    this._tokenHash = props.tokenHash;
    this._familyId = props.familyId;
    this._clientId = props.clientId;
    this._userId = props.userId;
    this._scope = [...props.scope];
    this._expiresAt = props.expiresAt;
    this._revokedAt = props.revokedAt;
    this._createdAt = props.createdAt;
  }

  public static newFamilyId(): string {
    return randomUUIDv7();
  }

  public static create(props: CreateProps, now: Date = new Date()): RefreshToken {
    if (!SHA256_HEX.test(props.tokenHash)) {
      throw new InvalidArgumentError('tokenHash must be a SHA-256 hex digest.', Code.INVALID_TOKEN_HASH);
    }
    if (props.expiresAt <= now) {
      throw new InvalidArgumentError('A refresh token cannot be created already expired.', Code.ALREADY_EXPIRED);
    }
    return new RefreshToken({
      ...props,
      id: randomUUIDv7(),
      familyId: props.familyId ?? RefreshToken.newFamilyId(),
      revokedAt: null,
      createdAt: now,
    });
  }

  public static restore(props: RefreshTokenProps): RefreshToken {
    return new RefreshToken(props);
  }

  get id() {
    return this._id;
  }
  get tokenHash() {
    return this._tokenHash;
  }
  get familyId() {
    return this._familyId;
  }
  get clientId() {
    return this._clientId;
  }
  get userId() {
    return this._userId;
  }
  get scope(): readonly string[] {
    return this._scope;
  }
  get expiresAt() {
    return this._expiresAt;
  }
  get revokedAt() {
    return this._revokedAt;
  }
  get createdAt() {
    return this._createdAt;
  }

  get isRevoked(): boolean {
    return this._revokedAt !== null;
  }

  isExpired(now: Date = new Date()): boolean {
    return this._expiresAt <= now;
  }

  isActive(now: Date = new Date()): boolean {
    return !this.isRevoked && !this.isExpired(now);
  }

  belongsTo(clientId: string): boolean {
    return this._clientId === clientId;
  }

  toJSON() {
    return {
      id: this._id,
      familyId: this._familyId,
      clientId: this._clientId,
      userId: this._userId,
      scope: [...this._scope],
      expiresAt: this._expiresAt,
      revokedAt: this._revokedAt,
      createdAt: this._createdAt,
    };
  }
}
