import { AppError } from './app.error.js';

export class DatabaseError extends AppError {
  constructor(message: string, previousError?: Error) {
    super(message, 500, 'Database Error', previousError);
  }
}
