export class ErrorCode {
  private readonly _scope: string;
  private readonly _code: string;

  private constructor(scope: string, code: string) {
    this._scope = scope;
    this._code = code;
  }

  public static create(scope: string, code: string): ErrorCode {
    return new ErrorCode(scope, code);
  }

  public get scope(): string {
    return this._scope;
  }

  public get code(): string {
    return this._code;
  }

  public toString(): string {
    return `${this._scope}.${this._code}`;
  }

  public toJSON(): string {
    return this.toString();
  }
}
