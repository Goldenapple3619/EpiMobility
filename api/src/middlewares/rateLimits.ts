import type { NextFunction, Request, Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { tooManyRequests } from '../lib/httpError';

/** Réponse commune quand une limite est atteinte (même format que les autres erreurs) */
function onLimitReached(_req: Request, _res: Response, next: NextFunction) {
  next(tooManyRequests());
}

/** Limite générale par IP : 300 requêtes par minute */
export const globalLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: onLimitReached,
});

/** Limite stricte sur la connexion : 10 tentatives par 15 minutes et par IP */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: onLimitReached,
});
