import { createHash, randomBytes } from 'node:crypto';

/** Token de session aléatoire (256 bits) */
export function generateSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Hash du token : seul ce hash est stocké en base */
export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
