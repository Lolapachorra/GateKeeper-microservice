import { OAuthClient } from '../entities/oauth-client.entity.js';

export interface OAuthClientRepository {
  findByClientId(clientId: string): Promise<OAuthClient | null>;
  save(client: OAuthClient): Promise<void>;
  updateBranding(client: OAuthClient): Promise<void>;
}
