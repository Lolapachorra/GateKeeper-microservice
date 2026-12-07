import { ApiProperty } from '@nestjs/swagger';

export class AuthorizeResponseDto {
  @ApiProperty({
    description: 'Where to send the user: redirect_uri with `code` and `iss`.',
    example: 'http://localhost:5173/callback?code=abc&iss=http%3A%2F%2Flocalhost%3A3000',
  })
  redirect_to!: string;
}
