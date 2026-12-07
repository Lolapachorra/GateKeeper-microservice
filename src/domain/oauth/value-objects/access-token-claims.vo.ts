import { randomUUIDv7 } from 'node:crypto';
import { InvalidArgumentError } from '../../shared/errors/invalid-argument.error.js';
import type { Serializable } from '../../shared/interfaces/serializable.js';
import { AccessTokenClaimsErrorCode as Code } from '../errors/access-token-claims.error-codes.js';
import { ScopeHelper } from '../helpers/scope.helper.js';

/** Access token payload as it travels in the JWT (RFC 9068). */
export type AccessTokenPayload = {
  iss: string;
  sub: string;
  client_id: string;
  scope: string;
  /** The user's roles in the client; empty for client_credentials tokens. */
  roles: string[];
  iat: number;
  exp: number;
  jti: string;
  /** Refresh token family (login session); absent for client_credentials. */
  sid?: string;
};

type IssueProps = {
  issuer: string;
  subject: string;
  clientId: string;
  scope: readonly string[];
  roles?: readonly string[];
  sessionId?: string;
  lifetimeSeconds: number;
};

const toSeconds = (date: Date) => Math.floor(date.getTime() / 1000);

export class AccessTokenClaims implements Serializable {
  private readonly _payload: Readonly<AccessTokenPayload>;
  private readonly _scopes: readonly string[];

  private constructor(payload: AccessTokenPayload) {
    this._payload = { ...payload, roles: [...new Set(payload.roles)] };
    this._scopes = ScopeHelper.parseScope(payload.scope);
  }

  public static issue(props: IssueProps, now = new Date()): AccessTokenClaims {
    if (!Number.isInteger(props.lifetimeSeconds) || props.lifetimeSeconds <= 0) {
      throw new InvalidArgumentError('lifetime must be a positive number of seconds.', Code.INVALID_LIFETIME);
    }

    const issuedAt = toSeconds(now);
    return new AccessTokenClaims({
      iss: props.issuer,
      sub: props.subject,
      client_id: props.clientId,
      scope: ScopeHelper.formatScope([...props.scope]),
      roles: [...(props.roles ?? [])],
      iat: issuedAt,
      exp: issuedAt + props.lifetimeSeconds,
      jti: randomUUIDv7(),
      ...(props.sessionId === undefined ? {} : { sid: props.sessionId }),
    });
  }

  public static restore(payload: AccessTokenPayload): AccessTokenClaims {
    return new AccessTokenClaims(payload);
  }

  get issuer() {
    return this._payload.iss;
  }
  get subject() {
    return this._payload.sub;
  }
  get clientId() {
    return this._payload.client_id;
  }
  get scopes(): readonly string[] {
    return this._scopes;
  }
  get roles(): readonly string[] {
    return this._payload.roles;
  }
  get jti() {
    return this._payload.jti;
  }
  get sessionId(): string | undefined {
    return this._payload.sid;
  }
  get issuedAt(): Date {
    return new Date(this._payload.iat * 1000);
  }
  get expiresAt(): Date {
    return new Date(this._payload.exp * 1000);
  }

  isExpired(now = new Date()): boolean {
    return this.expiresAt.getTime() <= now.getTime();
  }

  hasRole(role: string): boolean {
    return this._payload.roles.includes(role);
  }

  belongsTo(clientId: string): boolean {
    return this._payload.client_id === clientId;
  }

  equals(other: AccessTokenClaims): boolean {
    const a = this._payload;
    const b = other._payload;
    return (
      a.iss === b.iss &&
      a.sub === b.sub &&
      a.client_id === b.client_id &&
      a.scope === b.scope &&
      a.roles.length === b.roles.length &&
      a.roles.every((role, index) => role === b.roles[index]) &&
      a.iat === b.iat &&
      a.exp === b.exp &&
      a.jti === b.jti &&
      a.sid === b.sid
    );
  }

  toJSON(): AccessTokenPayload {
    return { ...this._payload, roles: [...this._payload.roles] };
  }
}
