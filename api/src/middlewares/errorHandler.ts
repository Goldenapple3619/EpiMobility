import { Prisma } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { conflict, HttpError, notFound } from '../lib/httpError';
import { logger } from '../lib/logger';

/** Route inexistante */
export function notFoundHandler(req: Request, _res: Response, next: NextFunction) {
  next(notFound('ROUTE_NOT_FOUND', `Route ${req.method} ${req.path} introuvable`));
}

/** Erreurs de validation : une entrée par champ, pour que le front l'affiche au bon endroit */
function fromZodError(error: ZodError): HttpError {
  const details = error.issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));
  return new HttpError(400, 'VALIDATION_ERROR', 'Données invalides', details);
}

/** Erreurs Prisma connues traduites en erreurs HTTP */
function fromPrismaError(error: Prisma.PrismaClientKnownRequestError): HttpError | null {
  if (error.code === 'P2002') {
    return conflict('ALREADY_EXISTS', 'Cette ressource existe déjà');
  }
  if (error.code === 'P2003') {
    return conflict('RESOURCE_IN_USE', 'Ressource utilisée ailleurs, suppression impossible');
  }
  if (error.code === 'P2025') {
    return notFound('NOT_FOUND', 'Ressource introuvable');
  }
  return null;
}

/** Convertit n'importe quelle erreur en HttpError (null si inconnue) */
function toHttpError(error: unknown): HttpError | null {
  if (error instanceof HttpError) {
    return error;
  }
  if (error instanceof ZodError) {
    return fromZodError(error);
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return fromPrismaError(error);
  }
  return null;
}

/** Dernier middleware : format d'erreur unique { error: { code, message, details } } */
export function errorHandler(error: unknown, req: Request, res: Response, _next: NextFunction) {
  const httpError = toHttpError(error);
  if (!httpError) {
    logger.error({ err: error, path: req.path }, 'Erreur non gérée');
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Erreur interne' } });
    return;
  }
  const { status, code, message, details } = httpError;
  res.status(status).json({ error: { code, message, details } });
}
