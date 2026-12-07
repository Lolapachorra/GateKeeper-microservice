import { createHash } from 'node:crypto';

/**
 * Codes and refresh tokens are stored only as SHA-256 hashes, so a database
 * leak does not hand out usable credentials. Their entropy makes a slow hash
 * unnecessary.
 */
export const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');
