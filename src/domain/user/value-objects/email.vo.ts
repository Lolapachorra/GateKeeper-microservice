import { InvalidArgumentError } from '../../shared/errors/invalid-argument.error.js';
import { UserErrorCode as Code } from '../errors/user.error-codes.js';

const FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class Email {
  public static readonly MAX_LENGTH = 255;

  private constructor(private readonly _value: string) {}

  public static create(input: string): Email {
    const value = Email.normalize(input);

    if (!FORMAT.test(value)) {
      throw new InvalidArgumentError(`Invalid e-mail "${value}".`, Code.INVALID_EMAIL);
    }
    if (value.length > Email.MAX_LENGTH) {
      throw new InvalidArgumentError(`e-mail must have at most ${Email.MAX_LENGTH} characters.`, Code.EMAIL_TOO_LONG);
    }
    return new Email(value);
  }

  public static restore(value: string): Email {
    return new Email(Email.normalize(value));
  }

  private static normalize(value: string): string {
    return value.trim().toLowerCase();
  }

  get value(): string {
    return this._value;
  }

  equals(other: Email): boolean {
    return this._value === other._value;
  }

  toString(): string {
    return this._value;
  }

  toJSON(): string {
    return this._value;
  }
}
