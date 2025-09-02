export class AppError extends Error {
  protected statusCode: number;
  protected error: string;
  protected previousError: Error | null;
  protected shouldPrintInConsole: boolean;

  constructor(
    message: string,
    statusCode: number,
    error = 'Error',
    previousError?: Error,
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.error = error;
    this.previousError = previousError ?? null;
    this.shouldPrintInConsole = true;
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

  public getShouldPrintInConsole(): boolean {
    return this.shouldPrintInConsole;
  }

  public toResponseBody() {
    const base = {
      statusCode: this.getStatusCode(),
      message: this.message,
      ...this.getExtra(),
    };

    if (this.statusCode === 500 && this.previousError) {
      return { ...base, cause: this.previousError.message };
    }

    return base;
  }

  protected getExtra(): Record<string, unknown> {
    return {};
  }
}
