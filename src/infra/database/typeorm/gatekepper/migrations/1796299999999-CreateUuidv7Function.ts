import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * uuidv7() is built into Postgres 18 and later. On older servers (Supabase still runs 17) this
 * creates an equivalent public.uuidv7(): a 48-bit Unix timestamp in milliseconds followed by
 * random bits, with the version set to 7. Where the built-in exists, nothing is created.
 */
export class CreateUuidv7Function1796299999999 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $do$
      BEGIN
        IF to_regprocedure('uuidv7()') IS NULL THEN
          CREATE FUNCTION public.uuidv7() RETURNS uuid
          LANGUAGE sql VOLATILE PARALLEL SAFE
          AS $fn$
            SELECT encode(
              set_bit(
                set_bit(
                  overlay(
                    uuid_send(gen_random_uuid())
                    PLACING substring(int8send(floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint) FROM 3)
                    FROM 1 FOR 6
                  ),
                  52, 1
                ),
                53, 1
              ),
              'hex'
            )::uuid
          $fn$;
        END IF;
      END
      $do$;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Schema-qualified on purpose: on Postgres 18 this leaves the built-in pg_catalog.uuidv7() alone.
    await queryRunner.query('DROP FUNCTION IF EXISTS public.uuidv7()');
  }
}
