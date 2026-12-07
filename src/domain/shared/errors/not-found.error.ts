import { AppError } from './app.error.js';
import type { ErrorCode } from './error-code.js';

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found', errorCode?: ErrorCode) {
    super(message, 404, 'Not Found', undefined, errorCode);
  }
}
