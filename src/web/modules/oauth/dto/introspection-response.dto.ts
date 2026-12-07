import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class IntrospectionResponseDto {
  @ApiProperty()
  active!: boolean;

  @ApiPropertyOptional({ enum: ['Bearer', 'refresh_token'] })
  token_type?: string;

  @ApiPropertyOptional()
  sub?: string;

  @ApiPropertyOptional()
  client_id?: string;

  @ApiPropertyOptional()
  scope?: string;

  @ApiPropertyOptional({ type: [String], description: "The user's roles in the client (access tokens only)." })
  roles?: string[];

  @ApiPropertyOptional()
  iss?: string;

  @ApiPropertyOptional()
  iat?: number;

  @ApiPropertyOptional()
  exp?: number;

  @ApiPropertyOptional()
  jti?: string;
}
