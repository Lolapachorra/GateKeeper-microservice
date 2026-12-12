import { AuthorizationCode } from '../../../../../domain/oauth/entities/authorization-code.entity.js';
import type { OAuthAuthorizationCodeTypeormEntity } from '../entities/oauth-authorization-code-typeorm.entity.js';

export class AuthorizationCodeMapper {
  static toDomain(row: OAuthAuthorizationCodeTypeormEntity): AuthorizationCode {
    return AuthorizationCode.restore({
      codeHash: row.codeHash,
      clientId: row.clientId,
      userId: row.userId,
      redirectUri: row.redirectUri,
      scope: row.scope,
      codeChallenge: row.codeChallenge,
      codeChallengeMethod: 'S256',
      expiresAt: row.expiresAt,
    });
  }

  static toPersistence(code: AuthorizationCode) {
    return {
      codeHash: code.codeHash,
      clientId: code.clientId,
      userId: code.userId,
      redirectUri: code.redirectUri,
      scope: [...code.scope],
      codeChallenge: code.codeChallenge,
      codeChallengeMethod: code.codeChallengeMethod,
      expiresAt: code.expiresAt,
    };
  }
}
