import type { OAuthClient } from '../../../../../domain/oauth/entities/oauth-client.entity.js';
import type { OAuthClientRepository } from '../../../../../domain/oauth/repositories/oauth-client.repository.js';
import { OAuthClientTypeormEntity } from '../entities/oauth-client-typeorm.entity.js';
import { OAuthClientMapper } from '../mappers/oauth-client.mapper.js';
import { TransactionContext } from '../transaction-context.js';

export class TypeormOAuthClientRepository implements OAuthClientRepository {
  private get repository() {
    return TransactionContext.getManager().getRepository(OAuthClientTypeormEntity);
  }

  async findByClientId(clientId: string): Promise<OAuthClient | null> {
    const row = await this.repository.findOneBy({ clientId });
    return row ? OAuthClientMapper.toDomain(row) : null;
  }

  async save(client: OAuthClient): Promise<void> {
    await this.repository.insert(OAuthClientMapper.toPersistence(client));
  }

  async updateBranding(client: OAuthClient): Promise<void> {
    await this.repository.update({ clientId: client.clientId }, OAuthClientMapper.brandingToPersistence(client));
  }
}
