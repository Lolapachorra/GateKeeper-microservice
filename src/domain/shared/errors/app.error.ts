import type { ErrorCode } from './error-code.js';

export abstract class AppError extends Error {
  protected statusCode: number;
  protected error: string;
  protected previousError: Error | null;
  protected shouldPrintInConsole: boolean;
  protected errorCode: ErrorCode | null;

  constructor(message: string, statusCode: number, error = 'Error', previousError?: Error, errorCode?: ErrorCode) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.error = error;
    this.previousError = previousError ?? null;
    this.shouldPrintInConsole = true;
    this.errorCode = errorCode ?? null;
  }

  public getStatusCode(): number {
    return this.statusCode;
  }

  public getError(): string {
    return this.error;
  }

  public getPrevious(): Error | null {
    return this.previousError;
  }

  public getErrorCode(): ErrorCode | null {
    return this.errorCode;
  }

  public getShouldPrintInConsole(): boolean {
    return this.shouldPrintInConsole;
  }

  public toResponseBody(): Record<string, unknown> {
    const base = {
      error: this.error.toLowerCase().replace(/\s+/g, '_'),
      name: this.name,
      statusCode: this.getStatusCode(),
      error_description: this.message,
      message: this.message,
      errorCode: this.errorCode?.toString() ?? null,
      ...this.getExtra(),
    };

    if (this.statusCode === 500 && this.previousError) {
      return { ...base, cause: this.previousError.message };
    }

    return base;
  }

  /** Extra headers to send with the error response (e.g. WWW-Authenticate). */
  public getHeaders(): Record<string, string> {
    return {};
  }

  protected getExtra(): Record<string, unknown> {
    return {};
  }
}
