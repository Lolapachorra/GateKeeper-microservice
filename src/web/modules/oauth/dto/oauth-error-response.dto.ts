import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class OAuthErrorResponseDto {
  @ApiProperty({ example: 'invalid_grant' })
  error!: string;

  @ApiProperty({ example: 'Invalid grant: authorization code is invalid' })
  error_description!: string;

  @ApiPropertyOptional({ description: '/authorize only: error redirect for the client, when applicable.' })
  redirect_to?: string;
}
