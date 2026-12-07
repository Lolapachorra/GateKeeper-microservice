import type { RefreshToken } from '../entities/refresh-token.entity.js';

export interface RefreshTokenRepository {
  save(token: RefreshToken): Promise<void>;
  findByHash(tokenHash: string): Promise<RefreshToken | null>;
  revokeIfActive(id: string): Promise<boolean>;
  /**
   * Commits on its own, outside any open unit of work: it reacts to a stolen
   * token, and the request that detected it fails and rolls back.
   */
  revokeFamily(familyId: string): Promise<void>;
  /** A family with no stored tokens (client without refresh_token grant) is not revoked. */
  isFamilyRevoked(familyId: string): Promise<boolean>;
}
