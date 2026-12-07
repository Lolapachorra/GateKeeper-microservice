import { AppError } from './app.error.js';
import type { ErrorCode } from './error-code.js';

export class InvalidArgumentError extends AppError {
  constructor(message: string, errorCode?: ErrorCode) {
    super(message, 400, 'Invalid Argument', undefined, errorCode);
  }
}
