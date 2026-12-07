import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'oauth_authorization_codes' })
export class OAuthAuthorizationCodeTypeormEntity {
  @PrimaryColumn({ name: 'code_hash', type: 'char', length: 64 })
  codeHash!: string;

  @Column({ name: 'client_id', type: 'varchar', length: 100 })
  clientId!: string;

  @Column({ name: 'user_id', type: 'integer' })
  userId!: number;

  @Column({ name: 'redirect_uri', type: 'text' })
  redirectUri!: string;

  @Column({ type: 'text', array: true })
  scope!: string[];

  @Column({ name: 'code_challenge', type: 'varchar', length: 128 })
  codeChallenge!: string;

  @Column({ name: 'code_challenge_method', type: 'varchar', length: 10 })
  codeChallengeMethod!: string;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ name: 'used_at', type: 'timestamptz', nullable: true })
  usedAt!: Date | null;

  @Column({ name: 'issued_refresh_family_id', type: 'uuid', nullable: true })
  issuedRefreshFamilyId!: string | null;

  @Column({ name: 'issued_access_token_jti', type: 'uuid', nullable: true })
  issuedAccessTokenJti!: string | null;

  @Column({ name: 'issued_access_token_expires_at', type: 'timestamptz', nullable: true })
  issuedAccessTokenExpiresAt!: Date | null;

  @Column({ name: 'reused_at', type: 'timestamptz', nullable: true })
  reusedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
