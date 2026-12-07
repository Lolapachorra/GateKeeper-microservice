import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TokenResponseDto {
  @ApiProperty({ description: 'RS256 JWT.' })
  access_token!: string;

  @ApiProperty({ example: 'Bearer' })
  token_type!: string;

  @ApiProperty({ example: 900 })
  expires_in!: number;

  @ApiPropertyOptional({ description: 'Rotates on every use.' })
  refresh_token?: string;

  @ApiPropertyOptional({ example: 'read write' })
  scope?: string;
}
