import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { Email } from '../../../../domain/user/value-objects/email.vo.js';
import { Password } from '../../../../domain/user/value-objects/password.vo.js';

export class RegisterUserRequestDto {
  @ApiProperty({ example: 'Ada Lovelace', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @ApiProperty({ example: 'user@example.com', maxLength: Email.MAX_LENGTH })
  @IsEmail()
  @MaxLength(Email.MAX_LENGTH)
  email!: string;

  @ApiProperty({ example: 'a-long-password', minLength: Password.MIN_LENGTH, maxLength: Password.MAX_LENGTH })
  @IsString()
  @MinLength(Password.MIN_LENGTH)
  @MaxLength(Password.MAX_LENGTH)
  password!: string;
}
