import { conflict, notFound } from '../../lib/httpError';
import { prisma } from '../../lib/prisma';
import type { CriterionCreate, CriterionUpdate } from './schemas';

export function listCriteria() {
  return prisma.criterion.findMany({ orderBy: { createdAt: 'asc' } });
}

export async function getCriterion(key: string) {
  const criterion = await prisma.criterion.findUnique({ where: { key } });
  if (!criterion) {
    throw notFound('CRITERION_NOT_FOUND', 'Critère introuvable');
  }
  return criterion;
}

/** Ajoute un critère : aucune modification de code nécessaire */
export function createCriterion(body: CriterionCreate) {
  return prisma.criterion.create({ data: { ...body, source: 'ATTRIBUTE' } });
}

/** Les configurations existantes ne changent pas : elles gardent leur copie des bornes */
export async function updateCriterion(key: string, body: CriterionUpdate) {
  await getCriterion(key);
  return prisma.criterion.update({ where: { key }, data: body });
}

/** Les critères de base (GPA, anglais, vie associative) ne sont pas supprimables */
export async function deleteCriterion(key: string): Promise<void> {
  const criterion = await getCriterion(key);
  if (criterion.source === 'BUILTIN') {
    throw conflict('BUILTIN_CRITERION', 'Un critère de base ne peut pas être supprimé');
  }
  await prisma.criterion.delete({ where: { key } });
}
