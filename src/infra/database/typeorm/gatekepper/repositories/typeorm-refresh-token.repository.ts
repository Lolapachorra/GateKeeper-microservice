import { IsNull } from 'typeorm';
import type { RefreshToken } from '../../../../../domain/oauth/entities/refresh-token.entity.js';
import type { RefreshTokenRepository } from '../../../../../domain/oauth/repositories/refresh-token.repository.js';
import { GatekeeperDataSource } from '../connection.js';
import { OAuthRefreshTokenTypeormEntity } from '../entities/oauth-refresh-token-typeorm.entity.js';
import { RefreshTokenMapper } from '../mappers/refresh-token.mapper.js';
import { TransactionContext } from '../transaction-context.js';

export class TypeormRefreshTokenRepository implements RefreshTokenRepository {
  private get repository() {
    return TransactionContext.getManager().getRepository(OAuthRefreshTokenTypeormEntity);
  }

  async save(token: RefreshToken): Promise<void> {
    await this.repository.insert(RefreshTokenMapper.toPersistence(token));
  }

  async findByHash(tokenHash: string): Promise<RefreshToken | null> {
    const row = await this.repository.findOneBy({ tokenHash });
    return row ? RefreshTokenMapper.toDomain(row) : null;
  }

  async revokeIfActive(id: string): Promise<boolean> {
    const result = await this.repository.update({ id, revokedAt: IsNull() }, { revokedAt: () => 'now()' });
    return (result.affected ?? 0) > 0;
  }

  async revokeFamily(familyId: string): Promise<void> {
    await GatekeeperDataSource.manager
      .getRepository(OAuthRefreshTokenTypeormEntity)
      .update({ familyId, revokedAt: IsNull() }, { revokedAt: () => 'now()' });
  }

  async isFamilyRevoked(familyId: string): Promise<boolean> {
    const [row] = (await TransactionContext.getManager().query(
      `SELECT EXISTS (SELECT 1 FROM oauth_refresh_tokens WHERE family_id = $1) AS known,
              EXISTS (SELECT 1 FROM oauth_refresh_tokens WHERE family_id = $1 AND revoked_at IS NULL) AS live`,
      [familyId],
    )) as { known: boolean; live: boolean }[];
    return row?.known === true && !row.live;
  }
}
