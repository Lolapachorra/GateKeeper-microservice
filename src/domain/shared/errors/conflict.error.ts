import { AppError } from './app.error.js';
import type { ErrorCode } from './error-code.js';

export class ConflictError extends AppError {
  constructor(message = 'Conflict.', errorCode?: ErrorCode) {
    super(message, 409, 'Conflict', undefined, errorCode);
  }
}
