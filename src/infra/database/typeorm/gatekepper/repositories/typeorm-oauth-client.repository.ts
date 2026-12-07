import { OAuthClient } from '../../../../../domain/oauth/entities/oauth-client.entity.js';
import { isSupportedGrantType } from '../../../../../domain/oauth/enums/grant-type.js';
import type { OAuthClientRepository } from '../../../../../domain/oauth/repositories/oauth-client.repository.js';
import { OAuthClientTypeormEntity } from '../entities/oauth-client-typeorm.entity.js';
import { TransactionContext } from '../transaction-context.js';

export class TypeormOAuthClientRepository implements OAuthClientRepository {
  private get repository() {
    return TransactionContext.getManager().getRepository(OAuthClientTypeormEntity);
  }

  async findByClientId(clientId: string): Promise<OAuthClient | null> {
    const row = await this.repository.findOneBy({ clientId });
    if (!row) return null;

    return OAuthClient.restore({
      id: row.id,
      clientId: row.clientId,
      clientSecretHash: row.clientSecretHash,
      name: row.name,
      redirectUris: row.redirectUris,
      grantTypes: row.grantTypes.filter(isSupportedGrantType),
      scopes: row.scopes,
      createdAt: row.createdAt,
    });
  }

  async save(client: OAuthClient): Promise<void> {
    await this.repository.insert({
      id: client.id,
      clientId: client.clientId,
      clientSecretHash: client.clientSecretHash,
      name: client.name,
      redirectUris: [...client.redirectUris],
      grantTypes: [...client.grantTypes],
      scopes: [...client.scopes],
      createdAt: client.createdAt,
    });
  }
}
