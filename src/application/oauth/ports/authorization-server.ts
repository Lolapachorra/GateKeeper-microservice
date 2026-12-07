export type HttpHeaders = Record<string, string | string[] | undefined>;

export type OAuthRequest = {
  headers: HttpHeaders;
  params: Record<string, unknown>;
};

export type TokenResponse = {
  body: Record<string, unknown>;
  headers: Record<string, string>;
};

export interface AuthorizationServer {
  authorize(request: OAuthRequest, userId: number): Promise<string>;
  token(request: OAuthRequest): Promise<TokenResponse>;
}
