import { AppError } from './app.error.js';
import type { ErrorCode } from './error-code.js';

export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden.', errorCode?: ErrorCode) {
    super(message, 403, 'Forbidden', undefined, errorCode);
  }
}
