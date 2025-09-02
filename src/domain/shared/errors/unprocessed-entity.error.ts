import { AppError } from './app.error';

export class UnprocessedEntityError extends AppError {
  private errors: string[];

  constructor(errors: string[]) {
    super('Validation error', 422, 'Unprocessable Entity');
    this.errors = errors ?? [];
  }

  getErrors(): string[] {
    return this.errors;
  }

  public toResponseBody() {
    return {
      statusCode: this.getStatusCode(),
      message: this.message,
      errors: this.getErrors(),
    };
  }
}
