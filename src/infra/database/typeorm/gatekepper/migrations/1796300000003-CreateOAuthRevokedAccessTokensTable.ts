import { type MigrationInterface, type QueryRunner, Table } from 'typeorm';

export class CreateOAuthRevokedAccessTokensTable1796300000003 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'oauth_revoked_access_tokens',
        columns: [
          {
            // `jti` claim of the revoked access token.
            name: 'jti',
            type: 'uuid',
            isPrimary: true,
          },
          {
            // After this the token is expired anyway, so the row can be purged.
            name: 'expires_at',
            type: 'timestamptz',
            isNullable: false,
          },
        ],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('oauth_revoked_access_tokens');
  }
}
