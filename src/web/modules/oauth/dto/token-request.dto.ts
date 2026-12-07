import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Documentation only: the /token body is read as raw OAuth params and validated
 * by the OAuth library, so these classes never reach a ValidationPipe. One per
 * grant, so the spec says exactly which fields each grant takes.
 */
abstract class ClientAuthDto {
  @ApiPropertyOptional({
    description: 'Public clients, or client_secret_post. Confidential clients may use HTTP Basic instead.',
  })
  client_id?: string;

  @ApiPropertyOptional({ description: 'Confidential clients only (client_secret_post). Prefer HTTP Basic.' })
  client_secret?: string;
}

export class AuthorizationCodeTokenRequestDto extends ClientAuthDto {
  @ApiProperty({ enum: ['authorization_code'] })
  grant_type!: 'authorization_code';

  @ApiProperty({ description: 'The code from /authorize. Single use, expires in 60 s.' })
  code!: string;

  @ApiProperty({ description: 'The same value sent to /authorize.' })
  redirect_uri!: string;

  @ApiProperty({ description: 'The PKCE verifier whose S256 hash was sent as code_challenge.' })
  code_verifier!: string;
}

export class RefreshTokenRequestDto extends ClientAuthDto {
  @ApiProperty({ enum: ['refresh_token'] })
  grant_type!: 'refresh_token';

  @ApiProperty({ description: 'Single use: each refresh returns a new one (rotation).' })
  refresh_token!: string;

  @ApiPropertyOptional({ description: 'May only narrow the originally granted scope. Omit to keep it.' })
  scope?: string;
}

export class ClientCredentialsTokenRequestDto extends ClientAuthDto {
  @ApiProperty({ enum: ['client_credentials'] })
  grant_type!: 'client_credentials';

  @ApiPropertyOptional({ description: "Subset of the client's registered scopes. Omit for all of them." })
  scope?: string;
}

export const TOKEN_REQUEST_DTOS = [
  AuthorizationCodeTokenRequestDto,
  RefreshTokenRequestDto,
  ClientCredentialsTokenRequestDto,
] as const;
