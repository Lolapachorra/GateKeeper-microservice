import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'oauth_revoked_access_tokens' })
export class OAuthRevokedAccessTokenTypeormEntity {
  @PrimaryColumn({ type: 'uuid' })
  jti!: string;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date;
}
