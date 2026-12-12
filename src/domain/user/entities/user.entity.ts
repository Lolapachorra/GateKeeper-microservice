import { InvalidArgumentError } from '../../shared/errors/invalid-argument.error.js';
import type { Serializable } from '../../shared/interfaces/serializable.js';
import { UserErrorCode as Code } from '../errors/user.error-codes.js';
import type { Email } from '../value-objects/email.vo.js';

const NAME_MAX_LENGTH = 255;

export type UserProps = {
  id?: number;
  name: string;
  password: string;
  email: Email;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

type CreateProps = Omit<UserProps, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>;

export class User implements Serializable {
  private readonly _id?: number;
  private readonly _name: string;
  private readonly _password: string;
  private readonly _email: Email;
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

  public static create(props: CreateProps): User {
    if (!props.name.trim()) {
      throw new InvalidArgumentError('name is required.', Code.NAME_REQUIRED);
    }
    if (props.name.length > NAME_MAX_LENGTH) {
      throw new InvalidArgumentError(`name must have at most ${NAME_MAX_LENGTH} characters.`, Code.NAME_TOO_LONG);
    }
    if (!props.password) {
      throw new InvalidArgumentError('password is required.', Code.PASSWORD_REQUIRED);
    }

    const now = new Date();
    return new User({
      ...props,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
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
      email: this._email.value,
      createdAt: this._createdAt,
      updatedAt: this._updatedAt,
      deletedAt: this._deletedAt,
    };
  }
}
