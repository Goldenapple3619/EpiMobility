import argon2 from 'argon2';

/** Hache un mot de passe avec Argon2id */
export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, { type: argon2.argon2id });
}

/** Vérifie un mot de passe contre son hash */
export function verifyPassword(hash: string, password: string): Promise<boolean> {
  return argon2.verify(hash, password);
}
