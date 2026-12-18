import { IsString, MaxLength } from 'class-validator';
import { Email } from '../../../../domain/user/value-objects/email.vo.js';
import { Password } from '../../../../domain/user/value-objects/password.vo.js';
import { AuthorizeParamsDto } from './authorize-params.dto.js';

export class LoginFormDto extends AuthorizeParamsDto {
  @IsString()
  @MaxLength(Email.MAX_LENGTH)
  email!: string;

  @IsString()
  @MaxLength(Password.MAX_LENGTH)
  password!: string;

  @IsString()
  @MaxLength(100)
  csrf_token!: string;
}

export class RegisterFormDto extends LoginFormDto {
  @IsString()
  @MaxLength(255)
  name!: string;

  @IsString()
  @MaxLength(Password.MAX_LENGTH)
  password_confirmation!: string;
}
