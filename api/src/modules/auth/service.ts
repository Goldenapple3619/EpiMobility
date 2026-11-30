import { randomBytes } from 'node:crypto';
import type { Role } from '@prisma/client';
import { env } from '../../config/env';
import { unauthorized } from '../../lib/httpError';
import { hashPassword, verifyPassword } from '../../lib/password';
import { prisma } from '../../lib/prisma';
import { generateSessionToken, hashSessionToken } from '../../lib/tokens';

export interface SessionMeta {
  ip?: string;
  userAgent?: string;
}

export interface PublicUser {
  id: string;
  email: string;
  role: Role;
  studentId: string | null;
}

/** Données de l'utilisateur exposables au client (jamais le hash) */
export function toPublicUser(user: {
  id: string;
  email: string;
  role: Role;
  student: { id: string } | null;
}): PublicUser {
  return { id: user.id, email: user.email, role: user.role, studentId: user.student?.id ?? null };
}

/** Date d'expiration d'une nouvelle session */
function sessionExpiry(): Date {
  return new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);
}

/** Crée une session et renvoie le token en clair (une seule fois) */
export async function createSession(userId: string, meta: SessionMeta): Promise<string> {
  const token = generateSessionToken();
  await prisma.session.create({
    data: { userId, tokenHash: hashSessionToken(token), expiresAt: sessionExpiry(), ...meta },
  });
  return token;
}

/** Session valide correspondant au token, avec son utilisateur */
export async function findActiveSession(token: string) {
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    include: { user: { include: { student: { select: { id: true } } } } },
  });
  return session && session.expiresAt > new Date() ? session : null;
}

/** Hash factice : vérifié quand l'email est inconnu, pour que le temps de réponse soit le même */
let dummyHash: Promise<string> | null = null;
function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword(randomBytes(16).toString('hex'));
  return dummyHash;
}

/**
 * Vérifie les identifiants. Message volontairement identique dans tous les cas d'échec,
 * et même coût de calcul : impossible de deviner si un email existe.
 */
export async function checkCredentials(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    include: { student: { select: { id: true } } },
  });
  const valid = await verifyPassword(user?.passwordHash ?? (await getDummyHash()), password);
  if (!user || !valid) {
    throw unauthorized('Email ou mot de passe incorrect');
  }
  return user;
}

/** Supprime les sessions expirées (appelé à chaque connexion) */
export async function purgeExpiredSessions(): Promise<number> {
  const { count } = await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  return count;
}

/** Connexion complète : identifiants vérifiés puis session créée */
export async function login(email: string, password: string, meta: SessionMeta) {
  const user = await checkCredentials(email, password);
  await purgeExpiredSessions();
  const token = await createSession(user.id, meta);
  return { token, user: toPublicUser(user) };
}

/** Déconnexion : supprime la session */
export async function deleteSession(sessionId: string): Promise<void> {
  await prisma.session.delete({ where: { id: sessionId } });
}

/** Déconnexion de tous les appareils : révoque toutes les sessions de l'utilisateur */
export async function deleteAllSessions(userId: string): Promise<number> {
  const { count } = await prisma.session.deleteMany({ where: { userId } });
  return count;
}

/** Utilisateur connecté */
export async function getCurrentUser(userId: string): Promise<PublicUser> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: { student: { select: { id: true } } },
  });
  return toPublicUser(user);
}
