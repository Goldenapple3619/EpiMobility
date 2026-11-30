import pino from 'pino';
import { env } from '../config/env';

/** Champs jamais écrits dans les logs : tokens de session, cookies, mots de passe */
export const REDACTED_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  'password',
  '*.password',
  'token',
  '*.token',
];

/** Logs lisibles en développement, JSON en production, muets en test */
export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : 'info',
  redact: { paths: REDACTED_PATHS, censor: '[masqué]' },
  transport: env.NODE_ENV === 'development' ? { target: 'pino-pretty' } : undefined,
});
