import { randomBytes } from 'node:crypto';
import { env } from '../config/env';
import { logger } from './logger';

export type DemoAccount = 'admin' | 'student';

const generated = new Map<DemoAccount, string>();

/** Mot de passe aléatoire robuste (128 bits) */
function generatePassword(): string {
  return randomBytes(16).toString('base64url');
}

/**
 * Mot de passe des comptes de démo : celui du .env, sinon un mot de passe aléatoire
 * généré une fois par processus et affiché une seule fois dans la console.
 */
export function resolveDemoPassword(account: DemoAccount): string {
  const configured = account === 'admin' ? env.DEMO_ADMIN_PASSWORD : env.DEMO_STUDENT_PASSWORD;
  if (configured) {
    return configured;
  }
  const existing = generated.get(account);
  if (existing) {
    return existing;
  }
  const password = generatePassword();
  generated.set(account, password);
  const variable = account === 'admin' ? 'DEMO_ADMIN_PASSWORD' : 'DEMO_STUDENT_PASSWORD';
  // Affiché directement (pas via le logger, qui masque les mots de passe) : à noter tout de suite
  console.warn(`${variable} absent : mot de passe ${account} généré pour la démo : ${password}`);
  logger.warn(`${variable} absent, mot de passe de démo généré (voir la console)`);
  return password;
}
