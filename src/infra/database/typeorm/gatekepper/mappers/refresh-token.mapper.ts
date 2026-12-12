import { RefreshToken } from '../../../../../domain/oauth/entities/refresh-token.entity.js';
import type { OAuthRefreshTokenTypeormEntity } from '../entities/oauth-refresh-token-typeorm.entity.js';

export class RefreshTokenMapper {
  static toDomain(row: OAuthRefreshTokenTypeormEntity): RefreshToken {
    return RefreshToken.restore({
      id: row.id,
      tokenHash: row.tokenHash,
      familyId: row.familyId,
      clientId: row.clientId,
      userId: row.userId,
      scope: row.scope,
      expiresAt: row.expiresAt,
      revokedAt: row.revokedAt,
      createdAt: row.createdAt,
    });
  }

  static toPersistence(token: RefreshToken) {
    return {
      id: token.id,
      tokenHash: token.tokenHash,
      familyId: token.familyId,
      clientId: token.clientId,
      userId: token.userId,
      scope: [...token.scope],
      expiresAt: token.expiresAt,
      revokedAt: token.revokedAt,
      createdAt: token.createdAt,
    };
  }
}
