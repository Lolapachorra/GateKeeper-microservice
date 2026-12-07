import { Inject, Injectable } from '@nestjs/common';
import OAuth2Server from '@node-oauth/oauth2-server';
import type {
  AuthorizationServer,
  OAuthRequest,
  TokenResponse,
} from '../../application/oauth/ports/authorization-server.js';
import { fromLibraryError } from './oauth2-errors.js';
import type { OAuthUser } from './oauth2-model.js';
import { OAUTH2_SERVER } from './oauth2-server.provider.js';

const toLibraryRequest = ({ headers, params }: OAuthRequest) =>
  new OAuth2Server.Request({ method: 'POST', headers, query: {}, body: params });

@Injectable()
export class NodeOAuth2ServerAdapter implements AuthorizationServer {
  constructor(@Inject(OAUTH2_SERVER) private readonly server: OAuth2Server) {}

  async authorize(request: OAuthRequest, userId: number): Promise<string> {
    const response = new OAuth2Server.Response();
    const user: OAuthUser = { kind: 'user', id: userId };

    try {
      await this.server.authorize(toLibraryRequest(request), response, {
        authenticateHandler: { handle: () => user },
      });
    } catch (error) {
      const location = response.get('location') as string | undefined;
      throw fromLibraryError(error, response, location ? { redirect_to: location } : {});
    }

    return response.get('location') as string;
  }

  async token(request: OAuthRequest): Promise<TokenResponse> {
    const response = new OAuth2Server.Response();

    try {
      await this.server.token(toLibraryRequest(request), response);
    } catch (error) {
      throw fromLibraryError(error, response);
    }

    return { body: response.body as Record<string, unknown>, headers: response.headers as Record<string, string> };
  }
}
