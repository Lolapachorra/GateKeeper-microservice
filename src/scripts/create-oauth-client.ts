/**
 * Registers an OAuth client and prints its credentials (the secret only once).
 *
 *   yarn build && yarn oauth:create-client --name "My SPA" --public \
 *     --grant authorization_code --grant refresh_token \
 *     --redirect-uri http://localhost:5173/callback --scope read
 *
 *   yarn oauth:create-client --name "Orders service" \
 *     --grant client_credentials --scope orders:read --scope orders:write
 *
 * Login page look (optional): --logo-url, --primary-color, --background-color.
 */
import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import 'reflect-metadata';
import { OAuthClient } from '../domain/oauth/entities/oauth-client.entity.js';
import { isSupportedGrantType, SUPPORTED_GRANT_TYPES } from '../domain/oauth/enums/grant-type.js';
import { ScopeHelper } from '../domain/oauth/helpers/scope.helper.js';
import { ClientBranding } from '../domain/oauth/value-objects/client-branding.vo.js';
import { AppError } from '../domain/shared/errors/app.error.js';
import { GatekeeperDataSource } from '../infra/database/typeorm/gatekepper/connection.js';
import { TypeormOAuthClientRepository } from '../infra/database/typeorm/gatekepper/repositories/typeorm-oauth-client.repository.js';
import { Sha256ClientSecretHasher } from '../infra/oauth/crypto/sha256-client-secret-hasher.js';
import { randomToken } from './helpers/random-token.helper.js';

const print = (line = '') => process.stdout.write(`${line}\n`);

const fail = (message: string): never => {
  process.stderr.write(`${message}\n`);
  process.exit(1);
};

const { values } = parseArgs({
  options: {
    name: { type: 'string' },
    'client-id': { type: 'string' },
    'redirect-uri': { type: 'string', multiple: true, default: [] },
    grant: { type: 'string', multiple: true, default: [] },
    scope: { type: 'string', multiple: true, default: [] },
    public: { type: 'boolean', default: false },
    'logo-url': { type: 'string' },
    'primary-color': { type: 'string' },
    'background-color': { type: 'string' },
  },
});

const name = values.name ?? fail('--name is required.');
const grants =
  values.grant.length > 0 ? values.grant : fail(`--grant is required (${SUPPORTED_GRANT_TYPES.join(', ')}).`);
const invalidGrant = grants.find((grant) => !isSupportedGrantType(grant));
if (invalidGrant) fail(`Unsupported grant "${invalidGrant}". Use: ${SUPPORTED_GRANT_TYPES.join(', ')}.`);
const grantTypes = grants.filter(isSupportedGrantType);

const clientId = values['client-id'] ?? randomUUID();
const clientSecret = values.public ? null : randomToken();

let client: OAuthClient;
try {
  client = OAuthClient.create({
    clientId,
    clientSecretHash: clientSecret ? await new Sha256ClientSecretHasher().hash(clientSecret) : null,
    name,
    redirectUris: values['redirect-uri'],
    grantTypes,
    scopes: ScopeHelper.parseScope(values.scope.join(' ')),
    branding: ClientBranding.create({
      logoUrl: values['logo-url'] ?? null,
      primaryColor: values['primary-color'] ?? null,
      backgroundColor: values['background-color'] ?? null,
    }),
  });
} catch (error) {
  if (error instanceof AppError) fail(error.message);
  throw error;
}

await GatekeeperDataSource.initialize();
try {
  await new TypeormOAuthClientRepository().save(client);
} finally {
  await GatekeeperDataSource.destroy();
}

print(`Client "${name}" created.`);
print(`client_id:     ${clientId}`);
if (clientSecret) {
  print(`client_secret: ${clientSecret}`);
  print();
  print('Store the secret now: only its hash is kept and it cannot be shown again.');
} else {
  print('Public client: no secret; use PKCE.');
}
