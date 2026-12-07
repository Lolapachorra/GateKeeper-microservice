import { AppError } from './app.error.js';

export class UnprocessedEntityError extends AppError {
  private readonly errors: string[];

  constructor(errors: string[]) {
    super(errors[0] ?? 'Validation error', 422, 'Unprocessable Entity');
    this.errors = errors ?? [];
  }

  getErrors(): string[] {
    return this.errors;
  }

  protected getExtra(): Record<string, unknown> {
    return {
      errors: this.getErrors(),
    };
  }
}
