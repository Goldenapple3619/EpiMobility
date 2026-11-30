import type { Role } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { forbidden, unauthorized } from '../lib/httpError';

/** Autorise uniquement les rôles donnés. À placer après `authenticate`. */
export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      throw unauthorized();
    }
    if (!roles.includes(req.auth.role)) {
      throw forbidden();
    }
    next();
  };
}
