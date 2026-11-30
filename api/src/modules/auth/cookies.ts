import type { CookieOptions, Response } from 'express';
import { env, isProduction } from '../../config/env';
import { SESSION_COOKIE } from '../../middlewares/authenticate';

/** Cookie inaccessible au JavaScript, envoyé uniquement en HTTPS en production */
function sessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: env.SESSION_TTL_HOURS * 60 * 60 * 1000,
  };
}

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE, token, sessionCookieOptions());
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE, { ...sessionCookieOptions(), maxAge: undefined });
}
