import { AppError } from '../../shared/errors/app.error.js';

/**
 * Error codes defined by RFC 6749 (section 5.2), RFC 7009 and RFC 7662.
 */
export type OAuthErrorCode =
  | 'invalid_request'
  | 'invalid_client'
  | 'invalid_grant'
  | 'unauthorized_client'
  | 'unsupported_grant_type'
  | 'unsupported_response_type'
  | 'invalid_scope'
  | 'access_denied'
  | 'server_error';

export class OAuthError extends AppError {
  private readonly headers: Record<string, string>;
  private readonly extra: Record<string, unknown>;

  constructor(
    public readonly code: OAuthErrorCode,
    description: string,
    statusCode = 400,
    headers: Record<string, string> = {},
    extra: Record<string, unknown> = {},
  ) {
    super(description, statusCode, code);
    this.shouldPrintInConsole = statusCode >= 500;
    this.headers = headers;
    this.extra = extra;
  }

  /** Where the client may be sent with this error, if anywhere. */
  get redirectTo(): string | undefined {
    const value = this.extra.redirect_to;
    return typeof value === 'string' ? value : undefined;
  }

  withRedirectTo(url: string): OAuthError {
    return new OAuthError(this.code, this.message, this.statusCode, this.headers, { ...this.extra, redirect_to: url });
  }

  public override getHeaders(): Record<string, string> {
    return { 'Cache-Control': 'no-store', ...this.headers };
  }

  public override toResponseBody(): Record<string, unknown> {
    return { error: this.code, error_description: this.message, ...this.extra };
  }

  static invalidRequest(description: string) {
    return new OAuthError('invalid_request', description);
  }

  static invalidClient(description = 'Client authentication failed.') {
    return new OAuthError('invalid_client', description, 401, {
      'WWW-Authenticate': 'Basic realm="gatekeeper"',
    });
  }

  static invalidGrant(description: string) {
    return new OAuthError('invalid_grant', description);
  }

  static unauthorizedClient(description: string) {
    return new OAuthError('unauthorized_client', description);
  }

  static unsupportedGrantType(grantType: string | undefined) {
    return new OAuthError('unsupported_grant_type', `Grant type "${grantType ?? ''}" is not supported.`);
  }

  static invalidScope(description: string) {
    return new OAuthError('invalid_scope', description);
  }
}
