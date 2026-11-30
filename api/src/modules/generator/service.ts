import { randomUUID } from 'node:crypto';
import { resolveDemoPassword } from '../../lib/demoPasswords';
import { generateStudents, type GeneratedStudent } from '../../generator/generateStudents';
import { hashPassword } from '../../lib/password';
import { prisma } from '../../lib/prisma';
import type { GeneratorRun } from './schemas';

/** Universités triées par slug : l'ordre ne dépend pas des ids aléatoires de la base */
function loadUniversities() {
  return prisma.university.findMany({
    select: { id: true, slug: true, minGpa: true, minEnglish: true },
    orderBy: { slug: 'asc' },
  });
}

/** Critères ajoutés par l'admin, pour leur générer des valeurs */
function loadExtraAttributes() {
  return prisma.criterion.findMany({
    where: { source: 'ATTRIBUTE' },
    select: { key: true, min: true, max: true },
    orderBy: { key: 'asc' },
  });
}

/** Supprime la cohorte actuelle et les simulations qui en dépendent */
async function clearStudents(): Promise<void> {
  await prisma.$transaction([
    prisma.simulation.deleteMany(),
    prisma.user.deleteMany({ where: { role: 'STUDENT' } }),
  ]);
}

/** Lignes à insérer pour un étudiant généré (compte, profil, vœux) */
function toRows(student: GeneratedStudent, passwordHash: string, slugToId: Map<string, string>) {
  const userId = randomUUID();
  const studentId = randomUUID();
  const { email, wishes, ...profile } = student;
  return {
    user: { id: userId, email, passwordHash, role: 'STUDENT' as const },
    student: { id: studentId, userId, ...profile },
    wishes: wishes.map((slug, index) => ({
      studentId,
      universityId: slugToId.get(slug) as string,
      rank: index + 1,
    })),
  };
}

/**
 * Regénère toute la cohorte. Même seed = mêmes étudiants.
 * Données de démo : tous les comptes partagent le même mot de passe (haché une seule fois).
 */
export async function regenerateStudents(options: GeneratorRun): Promise<{ count: number }> {
  const universities = await loadUniversities();
  const slugToId = new Map(universities.map((university) => [university.slug, university.id]));
  const generated = generateStudents({
    ...options,
    universityKeys: universities.map((university) => university.slug),
    universityThresholds: universities.map(({ minGpa, minEnglish }) => ({ minGpa, minEnglish })),
    extraAttributes: await loadExtraAttributes(),
  });
  const passwordHash = await hashPassword(resolveDemoPassword('student'));
  const rows = generated.map((student) => toRows(student, passwordHash, slugToId));
  await clearStudents();
  await prisma.$transaction([
    prisma.user.createMany({ data: rows.map((row) => row.user) }),
    prisma.student.createMany({ data: rows.map((row) => row.student) }),
    prisma.wish.createMany({ data: rows.flatMap((row) => row.wishes) }),
  ]);
  return { count: rows.length };
}
