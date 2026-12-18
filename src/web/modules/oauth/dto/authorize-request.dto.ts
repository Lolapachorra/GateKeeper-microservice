import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength } from 'class-validator';
import { Password } from '../../../../domain/user/value-objects/password.vo.js';
import { AuthorizeParamsDto } from './authorize-params.dto.js';

export class AuthorizeRequestDto extends AuthorizeParamsDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'secret' })
  @IsString()
  @MaxLength(Password.MAX_LENGTH)
  password!: string;
}
