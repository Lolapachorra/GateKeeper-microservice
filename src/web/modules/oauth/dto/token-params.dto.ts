import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TokenParamsDto {
  @ApiProperty()
  token!: string;

  @ApiPropertyOptional({ enum: ['access_token', 'refresh_token'] })
  token_type_hint?: string;

  @ApiPropertyOptional({ description: 'client_secret_post (prefer HTTP Basic).' })
  client_id?: string;

  @ApiPropertyOptional()
  client_secret?: string;
}
