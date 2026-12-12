import { ErrorCode } from '../../shared/errors/error-code.js';

const code = (name: string) => ErrorCode.create('user', name);

export const UserErrorCode = {
  NAME_REQUIRED: code('name_required'),
  NAME_TOO_LONG: code('name_too_long'),
  INVALID_EMAIL: code('invalid_email'),
  EMAIL_TOO_LONG: code('email_too_long'),
  EMAIL_ALREADY_REGISTERED: code('email_already_registered'),
  PASSWORD_REQUIRED: code('password_required'),
  PASSWORD_TOO_SHORT: code('password_too_short'),
  PASSWORD_TOO_LONG: code('password_too_long'),
} as const;
