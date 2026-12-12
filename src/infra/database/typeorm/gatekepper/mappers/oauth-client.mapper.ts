import { OAuthClient } from '../../../../../domain/oauth/entities/oauth-client.entity.js';
import { isSupportedGrantType } from '../../../../../domain/oauth/enums/grant-type.js';
import type { OAuthClientTypeormEntity } from '../entities/oauth-client-typeorm.entity.js';

export class OAuthClientMapper {
  static toDomain(row: OAuthClientTypeormEntity): OAuthClient {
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

  static toPersistence(client: OAuthClient) {
    return {
      id: client.id,
      clientId: client.clientId,
      clientSecretHash: client.clientSecretHash,
      name: client.name,
      redirectUris: [...client.redirectUris],
      grantTypes: [...client.grantTypes],
      scopes: [...client.scopes],
      createdAt: client.createdAt,
    };
  }
}
