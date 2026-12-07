import { type MigrationInterface, type QueryRunner, Table } from 'typeorm';

export class CreateOAuthClientsTable1796300000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'oauth_clients',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            default: 'uuidv7()',
          },
          {
            name: 'client_id',
            type: 'varchar',
            length: '100',
            isNullable: false,
            isUnique: true,
          },
          {
            // NULL for public clients (SPA/mobile), which use PKCE instead of a secret.
            name: 'client_secret_hash',
            type: 'varchar',
            length: '255',
            isNullable: true,
          },
          {
            name: 'name',
            type: 'varchar',
            length: '255',
            isNullable: false,
          },
          {
            name: 'redirect_uris',
            type: 'text',
            isArray: true,
            isNullable: false,
            default: "'{}'",
          },
          {
            name: 'grant_types',
            type: 'text',
            isArray: true,
            isNullable: false,
          },
          {
            name: 'scopes',
            type: 'text',
            isArray: true,
            isNullable: false,
            default: "'{}'",
          },
          {
            name: 'created_at',
            type: 'timestamptz',
            isNullable: false,
            default: 'now()',
          },
        ],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('oauth_clients');
  }
}
