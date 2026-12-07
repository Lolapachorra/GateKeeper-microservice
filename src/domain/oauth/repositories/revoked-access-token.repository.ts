export interface RevokedAccessTokenRepository {
  /** Commits on its own: a revocation must survive the rollback of the request that triggered it. */
  add(jti: string, expiresAt: Date): Promise<void>;
  isRevoked(jti: string): Promise<boolean>;
}
