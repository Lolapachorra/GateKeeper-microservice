import { ErrorCode } from '../../shared/errors/error-code.js';

const code = (name: string) => ErrorCode.create('user', name);

export const UserErrorCode = {
  NAME_REQUIRED: code('name_required'),
  NAME_TOO_LONG: code('name_too_long'),
  INVALID_EMAIL: code('invalid_email'),
  EMAIL_TOO_LONG: code('email_too_long'),
  PASSWORD_REQUIRED: code('password_required'),
} as const;
