import { AppError } from './app.error.js';
import type { ErrorCode } from './error-code.js';

export class BusinessError extends AppError {
  private readonly data?: Record<string, unknown>;

  constructor(message: string, errorCode?: ErrorCode, data?: Record<string, unknown>) {
    super(message, 422, undefined, undefined, errorCode);
    this.data = data;
  }

  public getData() {
    return this.data;
  }

  protected getExtra(): Record<string, unknown> {
    const extra: Record<string, unknown> = {};

    if (this.errorCode !== null) {
      extra.error_code = this.errorCode.toString();
    }

    if (this.data !== undefined) {
      extra.data = this.data;
    }

    return extra;
  }
}
