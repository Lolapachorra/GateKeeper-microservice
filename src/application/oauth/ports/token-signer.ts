import type { AccessTokenClaims } from '../../../domain/oauth/value-objects/access-token-claims.vo.js';

export interface TokenSigner {
  sign(claims: AccessTokenClaims): string;
  verify(token: string): AccessTokenClaims | null;
}
