import { type MigrationInterface, type QueryRunner, TableColumn } from 'typeorm';

export class AddBrandingToOAuthClients1796300000006 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumns('oauth_clients', [
      new TableColumn({ name: 'logo_url', type: 'varchar', length: '2048', isNullable: true }),
      new TableColumn({ name: 'primary_color', type: 'varchar', length: '7', isNullable: true }),
      new TableColumn({ name: 'background_color', type: 'varchar', length: '7', isNullable: true }),
    ]);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumns('oauth_clients', ['logo_url', 'primary_color', 'background_color']);
  }
}
