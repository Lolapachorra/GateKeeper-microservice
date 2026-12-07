/**
 * Development seed: one test user and one OAuth client per scenario.
 *
 *   yarn build && yarn seed:dev
 *
 * Safe to run again: the user's password is reset and the `dev-*` clients are
 * recreated with new secrets (deleting them also deletes their codes and
 * refresh tokens). Refuses to run when APP_ENV=production.
 */
import { randomUUIDv7 } from 'node:crypto';
import 'reflect-metadata';
import { In } from 'typeorm';
import ApplicationEnv from '../config/env.js';
import { OAuthClient } from '../domain/oauth/entities/oauth-client.entity.js';
import type { GrantType } from '../domain/oauth/enums/grant-type.js';
import { GatekeeperDataSource } from '../infra/database/typeorm/gatekepper/connection.js';
import { OAuthClientTypeormEntity } from '../infra/database/typeorm/gatekepper/entities/oauth-client-typeorm.entity.js';
import { UserTypeormEntity } from '../infra/database/typeorm/gatekepper/entities/user-typeorm.entity.js';
import { TypeormOAuthClientRepository } from '../infra/database/typeorm/gatekepper/repositories/typeorm-oauth-client.repository.js';
import { ScryptPasswordHasher } from '../infra/oauth/crypto/scrypt-password-hasher.js';
import { Sha256ClientSecretHasher } from '../infra/oauth/crypto/sha256-client-secret-hasher.js';
import { randomToken } from './helpers/random-token.helper.js';

const print = (line = '') => process.stdout.write(`${line}\n`);

if (ApplicationEnv.AppEnv === 'production') {
  process.stderr.write('seed:dev refuses to run with APP_ENV=production.\n');
  process.exit(1);
}

const DEV_USER = { name: 'Dev User', email: 'dev@gatekeeper.local', password: 'dev-password' };

type ClientSeed = {
  clientId: string;
  name: string;
  confidential: boolean;
  grants: GrantType[];
  scopes: string[];
  redirectUris: string[];
  use: string;
};

const CLIENTS: ClientSeed[] = [
  {
    clientId: 'dev-spa',
    name: 'Dev SPA (público)',
    confidential: false,
    grants: ['authorization_code', 'refresh_token'],
    scopes: ['read', 'write'],
    redirectUris: ['http://localhost:5173/callback'],
    use: 'Front direto: login com PKCE, sem secret',
  },
  {
    clientId: 'dev-bff',
    name: 'Dev BFF (confidencial)',
    confidential: true,
    grants: ['authorization_code', 'refresh_token'],
    scopes: ['read', 'write'],
    redirectUris: ['http://localhost:4000/callback'],
    use: 'Backend do front: login com PKCE + secret',
  },
  {
    clientId: 'dev-service',
    name: 'Dev Service (máquina)',
    confidential: true,
    grants: ['client_credentials'],
    scopes: ['orders:read', 'orders:write'],
    redirectUris: [],
    use: 'Serviço chamando serviço (client_credentials)',
  },
  {
    clientId: 'dev-resource-api',
    name: 'Dev Resource API',
    confidential: true,
    grants: ['client_credentials'],
    scopes: [],
    redirectUris: [],
    use: 'API que só valida tokens no /oauth/introspect',
  },
];

const hasher = new ScryptPasswordHasher();
const secretHasher = new Sha256ClientSecretHasher();
await GatekeeperDataSource.initialize();

const secrets = new Map<string, string>();
try {
  await GatekeeperDataSource.transaction(async (manager) => {
    // User: create, or reset the password if it already exists.
    const users = manager.getRepository(UserTypeormEntity);
    const password = await hasher.hash(DEV_USER.password);
    const existing = await users.findOne({ where: { email: DEV_USER.email }, withDeleted: true });
    if (existing) {
      await users.update(existing.id, { name: DEV_USER.name, password, deletedAt: null });
    } else {
      await users.insert({ name: DEV_USER.name, email: DEV_USER.email, password });
    }

    // Clients: recreate, so every run prints fresh, known secrets.
    await manager.getRepository(OAuthClientTypeormEntity).delete({ clientId: In(CLIENTS.map((c) => c.clientId)) });
    for (const seed of CLIENTS) {
      const secret = seed.confidential ? randomToken() : null;
      if (secret) secrets.set(seed.clientId, secret);
      await manager.getRepository(OAuthClientTypeormEntity).insert({
        id: randomUUIDv7(),
        clientId: seed.clientId,
        clientSecretHash: secret ? await secretHasher.hash(secret) : null,
        name: seed.name,
        redirectUris: seed.redirectUris,
        grantTypes: seed.grants,
        scopes: seed.scopes,
      });
    }
  });

  // Read the clients back through the app's own repository, so a mapping problem shows up here.
  const repository = new TypeormOAuthClientRepository();
  for (const seed of CLIENTS) {
    const saved = await repository.findByClientId(seed.clientId);
    if (!(saved instanceof OAuthClient) || saved.isConfidential !== seed.confidential) {
      throw new Error(`Client ${seed.clientId} was not saved as expected.`);
    }
  }
} finally {
  await GatekeeperDataSource.destroy();
}

print('Seed concluído.\n');
print(`Usuário:  ${DEV_USER.email}  /  ${DEV_USER.password}\n`);
for (const seed of CLIENTS) {
  print(`${seed.clientId}  —  ${seed.use}`);
  print(`  client_secret: ${secrets.get(seed.clientId) ?? '(público, sem secret)'}`);
  print(`  grants: ${seed.grants.join(', ')}  |  scopes: ${seed.scopes.join(' ') || '(nenhum)'}`);
  if (seed.redirectUris.length > 0) print(`  redirect_uri: ${seed.redirectUris.join(', ')}`);
  print();
}
print('Os secrets mudam a cada execução; só o hash fica no banco.');
