import * as path from 'node:path';
import { DataSource } from 'typeorm';
import ApplicationEnv from '../../../../config/env.js';
import { OAuthAuthorizationCodeTypeormEntity } from './entities/oauth-authorization-code-typeorm.entity.js';
import { OAuthClientTypeormEntity } from './entities/oauth-client-typeorm.entity.js';
import { OAuthRefreshTokenTypeormEntity } from './entities/oauth-refresh-token-typeorm.entity.js';
import { OAuthRevokedAccessTokenTypeormEntity } from './entities/oauth-revoked-access-token-typeorm.entity.js';
import { RoleTypeormEntity } from './entities/role-typeorm.entity.js';
import { UserRoleTypeormEntity } from './entities/user-role-typeorm.entity.js';
import { UserTypeormEntity } from './entities/user-typeorm.entity.js';

export const GatekeeperDataSource = new DataSource({
  type: 'postgres',
  url: ApplicationEnv.PostgreUrl,
  entities: [
    UserTypeormEntity,
    OAuthClientTypeormEntity,
    OAuthAuthorizationCodeTypeormEntity,
    OAuthRefreshTokenTypeormEntity,
    OAuthRevokedAccessTokenTypeormEntity,
    RoleTypeormEntity,
    UserRoleTypeormEntity,
  ],
  migrations: [path.resolve(import.meta.dirname, 'migrations', '*.js')],
  ssl: {
    rejectUnauthorized: false,
  },
});
