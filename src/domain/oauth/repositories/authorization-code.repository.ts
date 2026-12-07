import type { AuthorizationCode } from '../entities/authorization-code.entity.js';

/** What a code was exchanged for, so it can be revoked if the code shows up again. */
export type IssuedTokens = {
  /** Null when the client has no refresh_token grant. */
  refreshFamilyId: string | null;
  accessTokenJti: string;
  accessTokenExpiresAt: Date;
};

export interface AuthorizationCodeRepository {
  save(code: AuthorizationCode): Promise<void>;
  findActive(codeHash: string): Promise<AuthorizationCode | null>;
  /**
   * Atomically marks the code as used; false if it already was. Commits on its
   * own, outside any open unit of work: the code is burned before PKCE is
   * checked, and a failed check must not roll that back.
   */
  markUsed(codeHash: string): Promise<boolean>;
  /**
   * Records, inside the open unit of work, the tokens the code was exchanged
   * for, and locks the code until that work ends. False if the code was
   * already presented again (`flagReuse`): the exchange must then be aborted.
   */
  recordIssuedTokens(codeHash: string, issued: IssuedTokens): Promise<boolean>;
  /**
   * Flags a used code as presented again and returns the tokens it was
   * exchanged for, if any. Commits on its own. If an exchange of the code is
   * still running, waits for it, so its tokens are either returned here or
   * never issued.
   */
  flagReuse(codeHash: string): Promise<IssuedTokens | null>;
}
