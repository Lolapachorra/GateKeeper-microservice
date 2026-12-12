import { InvalidArgumentError } from '../../shared/errors/invalid-argument.error.js';
import { UserErrorCode as Code } from '../errors/user.error-codes.js';

const REDACTED = '[REDACTED]';

export class Password {
  public static readonly MIN_LENGTH = 8;
  public static readonly MAX_LENGTH = 255;

  readonly #value: string;

  private constructor(value: string) {
    this.#value = value;
  }

  public static create(value: string): Password {
    if (value.length < Password.MIN_LENGTH) {
      throw new InvalidArgumentError(
        `password must have at least ${Password.MIN_LENGTH} characters.`,
        Code.PASSWORD_TOO_SHORT,
      );
    }
    if (value.length > Password.MAX_LENGTH) {
      throw new InvalidArgumentError(
        `password must have at most ${Password.MAX_LENGTH} characters.`,
        Code.PASSWORD_TOO_LONG,
      );
    }
    return new Password(value);
  }

  get value(): string {
    return this.#value;
  }

  toString(): string {
    return REDACTED;
  }

  toJSON(): string {
    return REDACTED;
  }
}
