import type { NextFunction, Request, Response } from 'express';
import { unauthorized } from '../lib/httpError';
import { findActiveSession } from '../modules/auth/service';

export const SESSION_COOKIE = 'sid';

/** Token de session : cookie pour le web, header Bearer pour le mobile */
export function readSessionToken(req: Request): string | null {
  const cookieToken: unknown = req.cookies?.[SESSION_COOKIE];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }
  const header = req.headers.authorization;
  return header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : null;
}

/** Exige une session valide et attache l'utilisateur à la requête */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const token = readSessionToken(req);
  if (!token) {
    throw unauthorized();
  }
  const session = await findActiveSession(token);
  if (!session) {
    throw unauthorized('Session expirée ou invalide');
  }
  req.auth = {
    sessionId: session.id,
    userId: session.user.id,
    role: session.user.role,
    studentId: session.user.student?.id ?? null,
  };
  next();
}
