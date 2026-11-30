import type { Request } from 'express';
import { forbidden, unauthorized } from '../lib/httpError';

/** Utilisateur connecté (après `authenticate`) */
export function getAuth(req: Request): NonNullable<Request['auth']> {
  if (!req.auth) {
    throw unauthorized();
  }
  return req.auth;
}

/** Identifiant étudiant de l'utilisateur connecté */
export function getStudentId(req: Request): string {
  const { studentId } = getAuth(req);
  if (!studentId) {
    throw forbidden('Ce compte n’a pas de profil étudiant');
  }
  return studentId;
}
