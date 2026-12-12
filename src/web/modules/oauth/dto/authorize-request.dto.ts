import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { Password } from '../../../../domain/user/value-objects/password.vo.js';

/**
 * Any scheme, so native apps can use deep links (RFC 8252). This only checks the
 * format: what makes a URI safe is matching one registered for the client.
 */
const ABSOLUTE_URI = /^[a-z][a-z0-9+.-]*:\/\/\S+$/i;

export class AuthorizeRequestDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'secret' })
  @IsString()
  @MaxLength(Password.MAX_LENGTH)
  password!: string;

  @ApiProperty({ enum: ['code'], example: 'code' })
  @IsIn(['code'])
  response_type!: 'code';

  @ApiProperty({ example: 'my-frontend' })
  @IsString()
  client_id!: string;

  @ApiProperty({
    description: 'Must match a registered URI exactly, and be sent again to /token. Native apps may use a deep link.',
    example: 'http://localhost:5173/callback',
  })
  @Matches(ABSOLUTE_URI, { message: 'redirect_uri must be an absolute URI.' })
  redirect_uri!: string;

  @ApiPropertyOptional({ description: 'Space-delimited. Defaults to all scopes of the client.', example: 'read' })
  @IsOptional()
  @IsString()
  scope?: string;

  @ApiProperty({
    description: 'BASE64URL(SHA256(code_verifier)), 43 characters.',
    example: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
  })
  @Matches(/^[A-Za-z0-9_-]{43}$/, { message: 'code_challenge must be a base64url SHA-256 hash (43 chars).' })
  code_challenge!: string;

  @ApiProperty({
    description: 'Opaque value echoed back in the redirect; the client checks it to prevent CSRF.',
    example: 'af0ifjsldkj',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  state!: string;

  @ApiPropertyOptional({ enum: ['S256'], default: 'S256' })
  @IsOptional()
  @IsIn(['S256'])
  code_challenge_method?: 'S256';
}
