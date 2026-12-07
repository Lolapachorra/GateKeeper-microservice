import { InvalidArgumentError } from '../../shared/errors/invalid-argument.error.js';
import type { Serializable } from '../../shared/interfaces/serializable.js';
import { UserErrorCode as Code } from '../errors/user.error-codes.js';

const NAME_MAX_LENGTH = 255;
const EMAIL_MAX_LENGTH = 255;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type UserProps = {
  id?: number;
  name: string;
  password: string;
  email: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

type CreateProps = Omit<UserProps, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>;

export class User implements Serializable {
  private readonly _id?: number;
  private readonly _name: string;
  private readonly _password: string;
  private readonly _email: string;
  private readonly _createdAt: Date;
  private readonly _updatedAt: Date;
  private readonly _deletedAt: Date | null;

  private constructor(props: UserProps) {
    this._id = props.id;
    this._name = props.name;
    this._password = props.password;
    this._email = props.email;
    this._createdAt = props.createdAt;
    this._updatedAt = props.updatedAt;
    this._deletedAt = props.deletedAt;
  }

  /** E-mails are compared case-insensitively: they are stored and looked up in this form. */
  public static normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  public static create(input: CreateProps): User {
    const props = { ...input, email: User.normalizeEmail(input.email) };

    if (!props.name.trim()) {
      throw new InvalidArgumentError('name is required.', Code.NAME_REQUIRED);
    }
    if (props.name.length > NAME_MAX_LENGTH) {
      throw new InvalidArgumentError(`name must have at most ${NAME_MAX_LENGTH} characters.`, Code.NAME_TOO_LONG);
    }
    if (!EMAIL.test(props.email)) {
      throw new InvalidArgumentError(`Invalid e-mail "${props.email}".`, Code.INVALID_EMAIL);
    }
    if (props.email.length > EMAIL_MAX_LENGTH) {
      throw new InvalidArgumentError(`e-mail must have at most ${EMAIL_MAX_LENGTH} characters.`, Code.EMAIL_TOO_LONG);
    }
    if (!props.password) {
      throw new InvalidArgumentError('password is required.', Code.PASSWORD_REQUIRED);
    }

    const now = new Date();
    return new User({ ...props, createdAt: now, updatedAt: now, deletedAt: null });
  }

  public static restore(props: UserProps): User {
    return new User(props);
  }

  get id() {
    return this._id;
  }
  get name() {
    return this._name;
  }
  get email() {
    return this._email;
  }
  get password() {
    return this._password;
  }
  get createdAt() {
    return this._createdAt;
  }
  get updatedAt() {
    return this._updatedAt;
  }
  get deletedAt() {
    return this._deletedAt;
  }

  get isDeleted(): boolean {
    return this._deletedAt !== null;
  }

  toJSON() {
    return {
      id: this._id,
      name: this._name,
      email: this._email,
      createdAt: this._createdAt,
      updatedAt: this._updatedAt,
      deletedAt: this._deletedAt,
    };
  }
}
