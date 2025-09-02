type UserProps = {
  id?: number;
  name: string;
  password: string;
  email: string;
  telephone: number;
  address: string;
  token: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

type UserCreateInput = Omit<
  UserProps,
  'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'token'
>;

type UserRestoreInput = UserProps;

export class User {
  private _id?: number;
  private _name: string;
  private _password: string;
  private _email: string;
  private _telephone: number;
  private _address: string;
  private _token: string;
  private _createdAt: Date;
  private _updatedAt: Date;
  private _deletedAt: Date | null;

  private constructor(props: UserProps) {
    this._id = props.id;
    this._name = props.name;
    this._password = props.password;
    this._email = props.email;
    this._telephone = props.telephone;
    this._address = props.address;
    this._createdAt = props.createdAt;
    this._updatedAt = props.updatedAt;
    this._deletedAt = props.deletedAt;
  }

  public static create(props: UserCreateInput): User {
    return new User({
      ...props,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      token: '',
    });
  }

  public static restore(props: UserRestoreInput): User {
    return new User(props);
  }

  public get id() {
    return this._id;
  }
  public get name() {
    return this._name;
  }

  public get address() {
    return this._address;
  }

  public get email() {
    return this._email;
  }

  public get password() {
    return this._password;
  }

  public get telephone() {
    return this._telephone;
  }

  public get token() {
    return this._token;
  }
  public get createdAt() {
    return this._createdAt;
  }

  public get updatedAt() {
    return this._updatedAt;
  }

  public get deletedAt() {
    return this._deletedAt;
  }

  public toJSON() {
    return {
      id: this.id,
      name: this.name,
      password: this.password,
      email: this.email,
      telephone: this.telephone,
      address: this.address,
      token: this.token,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      deletedAt: this.deletedAt,
    };
  }
}
