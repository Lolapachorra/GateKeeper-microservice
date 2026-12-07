import { type MigrationInterface, type QueryRunner, Table } from 'typeorm';

export class CreateOAuthAuthorizationCodesTable1796300000001 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'oauth_authorization_codes',
        columns: [
          {
            // SHA-256 (hex) of the code; the code itself is never stored.
            name: 'code_hash',
            type: 'char',
            length: '64',
            isPrimary: true,
          },
          {
            name: 'client_id',
            type: 'varchar',
            length: '100',
            isNullable: false,
          },
          {
            name: 'user_id',
            type: 'integer',
            isNullable: false,
          },
          {
            name: 'redirect_uri',
            type: 'text',
            isNullable: false,
          },
          {
            name: 'scope',
            type: 'text',
            isArray: true,
            isNullable: false,
            default: "'{}'",
          },
          {
            name: 'code_challenge',
            type: 'varchar',
            length: '128',
            isNullable: false,
          },
          {
            name: 'code_challenge_method',
            type: 'varchar',
            length: '10',
            isNullable: false,
          },
          {
            name: 'expires_at',
            type: 'timestamptz',
            isNullable: false,
          },
          {
            name: 'used_at',
            type: 'timestamptz',
            isNullable: true,
          },
          {
            // Tokens the code was exchanged for: revoked if the code is presented again.
            name: 'issued_refresh_family_id',
            type: 'uuid',
            isNullable: true,
          },
          {
            name: 'issued_access_token_jti',
            type: 'uuid',
            isNullable: true,
          },
          {
            name: 'issued_access_token_expires_at',
            type: 'timestamptz',
            isNullable: true,
          },
          {
            name: 'reused_at',
            type: 'timestamptz',
            isNullable: true,
          },
          {
            name: 'created_at',
            type: 'timestamptz',
            isNullable: false,
            default: 'now()',
          },
        ],
        foreignKeys: [
          {
            columnNames: ['client_id'],
            referencedTableName: 'oauth_clients',
            referencedColumnNames: ['client_id'],
            onDelete: 'CASCADE',
          },
          {
            columnNames: ['user_id'],
            referencedTableName: 'users',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
          },
        ],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('oauth_authorization_codes');
  }
}
