import { AppError } from './app.error';

export class UnauthenticatedError extends AppError {
  constructor(message = 'Unauthorized.') {
    super(message, 401, 'Unauthorized');
    this.shouldPrintInConsole = false;
  }
}
