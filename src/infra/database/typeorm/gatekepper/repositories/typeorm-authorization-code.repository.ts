import { IsNull } from 'typeorm';
import { AuthorizationCode } from '../../../../../domain/oauth/entities/authorization-code.entity.js';
import type {
  AuthorizationCodeRepository,
  IssuedTokens,
} from '../../../../../domain/oauth/repositories/authorization-code.repository.js';
import { GatekeeperDataSource } from '../connection.js';
import { OAuthAuthorizationCodeTypeormEntity } from '../entities/oauth-authorization-code-typeorm.entity.js';
import { TransactionContext } from '../transaction-context.js';

export class TypeormAuthorizationCodeRepository implements AuthorizationCodeRepository {
  private get repository() {
    return TransactionContext.getManager().getRepository(OAuthAuthorizationCodeTypeormEntity);
  }

  async save(code: AuthorizationCode): Promise<void> {
    await this.repository.insert({
      codeHash: code.codeHash,
      clientId: code.clientId,
      userId: code.userId,
      redirectUri: code.redirectUri,
      scope: [...code.scope],
      codeChallenge: code.codeChallenge,
      codeChallengeMethod: code.codeChallengeMethod,
      expiresAt: code.expiresAt,
    });
  }

  async findActive(codeHash: string): Promise<AuthorizationCode | null> {
    const row = await this.repository.findOneBy({ codeHash, usedAt: IsNull() });
    if (!row) return null;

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

  async markUsed(codeHash: string): Promise<boolean> {
    const result = await GatekeeperDataSource.manager
      .getRepository(OAuthAuthorizationCodeTypeormEntity)
      .update({ codeHash, usedAt: IsNull() }, { usedAt: () => 'now()' });
    return (result.affected ?? 0) > 0;
  }

  async recordIssuedTokens(codeHash: string, issued: IssuedTokens): Promise<boolean> {
    // The row lock taken by this UPDATE is held until the unit of work ends, so
    // a concurrent `flagReuse` waits for it and then sees these tokens.
    const [rows] = (await TransactionContext.getManager().query(
      `UPDATE oauth_authorization_codes
          SET issued_refresh_family_id = $2, issued_access_token_jti = $3, issued_access_token_expires_at = $4
        WHERE code_hash = $1
    RETURNING reused_at`,
      [codeHash, issued.refreshFamilyId, issued.accessTokenJti, issued.accessTokenExpiresAt],
    )) as UpdateResult<{ reused_at: Date | null }>;
    return rows.length === 1 && rows[0]?.reused_at === null;
  }

  async flagReuse(codeHash: string): Promise<IssuedTokens | null> {
    // Outside the unit of work: the flag and the revocations it leads to must
    // survive the rollback of the request that presented the code again.
    const [rows] = (await GatekeeperDataSource.manager.query(
      `UPDATE oauth_authorization_codes
          SET reused_at = COALESCE(reused_at, now())
        WHERE code_hash = $1 AND used_at IS NOT NULL
    RETURNING issued_refresh_family_id, issued_access_token_jti, issued_access_token_expires_at`,
      [codeHash],
    )) as UpdateResult<{
      issued_refresh_family_id: string | null;
      issued_access_token_jti: string | null;
      issued_access_token_expires_at: Date | null;
    }>;
    const row = rows[0];
    if (!row?.issued_access_token_jti || !row.issued_access_token_expires_at) return null;

    return {
      refreshFamilyId: row.issued_refresh_family_id,
      accessTokenJti: row.issued_access_token_jti,
      accessTokenExpiresAt: row.issued_access_token_expires_at,
    };
  }
}

/** What `EntityManager.query` returns for an UPDATE on Postgres: the RETURNING rows and the row count. */
type UpdateResult<Row> = [Row[], number];
