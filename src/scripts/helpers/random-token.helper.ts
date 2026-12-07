import { randomBytes } from 'node:crypto';

/** URL-safe random token with 256 bits of entropy by default. */
export const randomToken = (bytes = 32): string => randomBytes(bytes).toString('base64url');
