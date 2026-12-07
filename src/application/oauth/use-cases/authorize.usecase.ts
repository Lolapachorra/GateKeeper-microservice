import { Inject, Injectable } from '@nestjs/common';
import { OAuthError } from '../../../domain/oauth/errors/oauth.error.js';
import { AuthenticateUserUseCase } from '../../user/authenticate-user.usecase.js';
import { OAUTH_DI } from '../di-tokens.js';
import type { OAuthConfig } from '../oauth.config.js';
import type { AuthorizationServer, OAuthRequest } from '../ports/authorization-server.js';

export type AuthorizeInput = {
  email: string;
  password: string;
  request: OAuthRequest;
};

/**
 * Authorization endpoint for first-party login screens: authenticates the
 * user and returns the URL to send them to, with the code or the error.
 */
@Injectable()
export class AuthorizeUseCase {
  constructor(
    private readonly authenticateUser: AuthenticateUserUseCase,
    @Inject(OAUTH_DI.AuthorizationServer) private readonly server: AuthorizationServer,
    @Inject(OAUTH_DI.Config) private readonly config: OAuthConfig,
  ) {}

  async execute({ email, password, request }: AuthorizeInput): Promise<{ redirectTo: string }> {
    const user = await this.authenticateUser.execute(email, password);
    if (!user?.id) throw new OAuthError('access_denied', 'Invalid e-mail or password.', 401);

    try {
      return { redirectTo: this.withIssuer(await this.server.authorize(request, user.id)) };
    } catch (error) {
      if (error instanceof OAuthError && error.redirectTo) {
        throw error.withRedirectTo(this.withIssuer(error.redirectTo));
      }
      throw error;
    }
  }

  /** RFC 9207: tells the client which server issued the response. */
  private withIssuer(location: string): string {
    const url = new URL(location);
    url.searchParams.set('iss', this.config.issuer);
    return url.toString();
  }
}
