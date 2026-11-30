/** Erreur métier renvoyée au client avec un statut HTTP et un code stable */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export const badRequest = (code: string, message: string, details?: unknown) =>
  new HttpError(400, code, message, details);

export const unauthorized = (message = 'Authentification requise') =>
  new HttpError(401, 'UNAUTHORIZED', message);

export const forbidden = (message = 'Accès refusé') => new HttpError(403, 'FORBIDDEN', message);

export const notFound = (code: string, message: string) => new HttpError(404, code, message);

export const conflict = (code: string, message: string) => new HttpError(409, code, message);

export const tooManyRequests = () =>
  new HttpError(429, 'TOO_MANY_REQUESTS', 'Trop de requêtes, réessayez plus tard');
