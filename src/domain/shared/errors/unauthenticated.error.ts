import { AppError } from './app.error.js';

export class UnauthenticatedError extends AppError {
  constructor(message = 'Unauthorized.') {
    super(message, 401, 'Unauthorized');
    this.shouldPrintInConsole = false;
  }
}
