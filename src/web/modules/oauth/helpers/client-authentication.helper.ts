import type { Request } from 'express';
import type { ClientAuthenticationInput } from '../../../../application/oauth/use-cases/authenticate-client.usecase.js';
import { type OAuthParams, readParam } from './params.helper.js';

export const clientAuthentication = (req: Request, body: OAuthParams): ClientAuthenticationInput => ({
  authorization: req.headers.authorization,
  clientId: readParam(body, 'client_id'),
  clientSecret: readParam(body, 'client_secret'),
});
