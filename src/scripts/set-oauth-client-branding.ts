/**
 * Changes how the login page looks for an existing client. Options left out keep their value;
 * pass an empty value (--primary-color "") to remove it.
 *
 *   yarn build && yarn oauth:set-branding --client-id onde-tem-banheiro-app \
 *     --logo-url https://cdn.example.com/logo.png --primary-color "#3b82f6" --background-color "#ffffff"
 */
import { parseArgs } from 'node:util';
import 'reflect-metadata';
import { ClientBranding, type ClientBrandingProps } from '../domain/oauth/value-objects/client-branding.vo.js';
import { AppError } from '../domain/shared/errors/app.error.js';
import { GatekeeperDataSource } from '../infra/database/typeorm/gatekepper/connection.js';
import { TypeormOAuthClientRepository } from '../infra/database/typeorm/gatekepper/repositories/typeorm-oauth-client.repository.js';

const print = (line = '') => process.stdout.write(`${line}\n`);

const fail = (message: string): never => {
  process.stderr.write(`${message}\n`);
  process.exit(1);
};

const { values } = parseArgs({
  options: {
    'client-id': { type: 'string' },
    'logo-url': { type: 'string' },
    'primary-color': { type: 'string' },
    'background-color': { type: 'string' },
  },
});

const clientId = values['client-id'] ?? fail('--client-id is required.');

const changes: Partial<ClientBrandingProps> = {};
if (values['logo-url'] !== undefined) changes.logoUrl = values['logo-url'] || null;
if (values['primary-color'] !== undefined) changes.primaryColor = values['primary-color'] || null;
if (values['background-color'] !== undefined) changes.backgroundColor = values['background-color'] || null;
if (Object.keys(changes).length === 0)
  fail('Nothing to change: pass --logo-url, --primary-color or --background-color.');

await GatekeeperDataSource.initialize();
let branding: ClientBranding;
try {
  const repository = new TypeormOAuthClientRepository();
  const client = (await repository.findByClientId(clientId)) ?? fail(`Client "${clientId}" not found.`);

  try {
    branding = client.branding.with(changes);
  } catch (error) {
    if (error instanceof AppError) fail(error.message);
    throw error;
  }

  await repository.updateBranding(client.withBranding(branding));
} finally {
  await GatekeeperDataSource.destroy();
}

print(`Branding of "${clientId}" updated.`);
print(JSON.stringify(branding.toJSON(), null, 2));
