import type { RevokedAccessTokenRepository } from '../../../../../domain/oauth/repositories/revoked-access-token.repository.js';
import { GatekeeperDataSource } from '../connection.js';
import { OAuthRevokedAccessTokenTypeormEntity } from '../entities/oauth-revoked-access-token-typeorm.entity.js';
import { TransactionContext } from '../transaction-context.js';

export class TypeormRevokedAccessTokenRepository implements RevokedAccessTokenRepository {
  private get repository() {
    return TransactionContext.getManager().getRepository(OAuthRevokedAccessTokenTypeormEntity);
  }

  async add(jti: string, expiresAt: Date): Promise<void> {
    await GatekeeperDataSource.manager
      .getRepository(OAuthRevokedAccessTokenTypeormEntity)
      .createQueryBuilder()
      .insert()
      .values({ jti, expiresAt })
      .orIgnore()
      .execute();
  }

  async isRevoked(jti: string): Promise<boolean> {
    return this.repository.existsBy({ jti });
  }
}
