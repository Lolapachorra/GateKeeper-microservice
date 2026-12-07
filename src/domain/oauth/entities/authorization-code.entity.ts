import { InvalidArgumentError } from '../../shared/errors/invalid-argument.error.js';
import type { Serializable } from '../../shared/interfaces/serializable.js';
import { AuthorizationCodeErrorCode as Code } from '../errors/authorization-code.error-codes.js';

const SHA256_HEX = /^[0-9a-f]{64}$/;
const S256_CHALLENGE = /^[A-Za-z0-9_-]{43}$/;

export type CodeChallengeMethod = 'S256';

export type AuthorizationCodeProps = {
  codeHash: string;
  clientId: string;
  userId: number;
  redirectUri: string;
  scope: readonly string[];
  codeChallenge: string;
  codeChallengeMethod: CodeChallengeMethod;
  expiresAt: Date;
};

type CreateProps = Omit<AuthorizationCodeProps, 'codeChallengeMethod'> & {
  codeChallengeMethod: string | undefined;
};

export class AuthorizationCode implements Serializable {
  private readonly _codeHash: string;
  private readonly _clientId: string;
  private readonly _userId: number;
  private readonly _redirectUri: string;
  private readonly _scope: readonly string[];
  private readonly _codeChallenge: string;
  private readonly _codeChallengeMethod: CodeChallengeMethod;
  private readonly _expiresAt: Date;

  private constructor(props: AuthorizationCodeProps) {
    this._codeHash = props.codeHash;
    this._clientId = props.clientId;
    this._userId = props.userId;
    this._redirectUri = props.redirectUri;
    this._scope = [...props.scope];
    this._codeChallenge = props.codeChallenge;
    this._codeChallengeMethod = props.codeChallengeMethod;
    this._expiresAt = props.expiresAt;
  }

  public static create(props: CreateProps, now: Date = new Date()): AuthorizationCode {
    if (!SHA256_HEX.test(props.codeHash)) {
      throw new InvalidArgumentError('codeHash must be a SHA-256 hex digest.', Code.INVALID_CODE_HASH);
    }
    if (!URL.canParse(props.redirectUri)) {
      throw new InvalidArgumentError(`Invalid redirect URI "${props.redirectUri}".`, Code.INVALID_REDIRECT_URI);
    }
    if (props.codeChallengeMethod !== 'S256') {
      throw new InvalidArgumentError(
        `Unsupported code_challenge_method "${props.codeChallengeMethod ?? ''}": only S256 is accepted.`,
        Code.UNSUPPORTED_CODE_CHALLENGE_METHOD,
      );
    }
    if (!S256_CHALLENGE.test(props.codeChallenge)) {
      throw new InvalidArgumentError(
        'code_challenge must be a base64url SHA-256 hash (43 characters).',
        Code.INVALID_CODE_CHALLENGE,
      );
    }
    if (props.expiresAt <= now) {
      throw new InvalidArgumentError('An authorization code cannot be created already expired.', Code.ALREADY_EXPIRED);
    }
    return new AuthorizationCode({ ...props, codeChallengeMethod: 'S256' });
  }

  public static restore(props: AuthorizationCodeProps): AuthorizationCode {
    return new AuthorizationCode(props);
  }

  get codeHash() {
    return this._codeHash;
  }
  get clientId() {
    return this._clientId;
  }
  get userId() {
    return this._userId;
  }
  get redirectUri() {
    return this._redirectUri;
  }
  get scope(): readonly string[] {
    return this._scope;
  }
  get codeChallenge() {
    return this._codeChallenge;
  }
  get codeChallengeMethod() {
    return this._codeChallengeMethod;
  }
  get expiresAt() {
    return this._expiresAt;
  }

  isExpired(now: Date = new Date()): boolean {
    return this._expiresAt <= now;
  }

  toJSON() {
    return {
      clientId: this._clientId,
      userId: this._userId,
      redirectUri: this._redirectUri,
      scope: [...this._scope],
      expiresAt: this._expiresAt,
    };
  }
}
