import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsIn, IsOptional, IsString, IsUrl, Matches, MaxLength, MinLength } from 'class-validator';

export class AuthorizeRequestDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'secret' })
  @IsString()
  @MaxLength(255)
  password!: string;

  @ApiProperty({ enum: ['code'], example: 'code' })
  @IsIn(['code'])
  response_type!: 'code';

  @ApiProperty({ example: 'my-frontend' })
  @IsString()
  client_id!: string;

  @ApiProperty({
    description: 'Must match a registered URI exactly, and be sent again to /token.',
    example: 'http://localhost:5173/callback',
  })
  @IsUrl({ require_tld: false, require_protocol: true })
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
