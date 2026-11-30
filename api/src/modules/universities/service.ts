import type { Prisma } from '@prisma/client';
import { notFound } from '../../lib/httpError';
import { paginated, toSkipTake } from '../../lib/pagination';
import { prisma } from '../../lib/prisma';
import type { UniversityBody, UniversityQuery } from './schemas';

const photoOrder = { kind: 'asc' } as const;

/** Traduit les filtres en clause Prisma */
export function buildWhere(query: UniversityQuery): Prisma.UniversityWhereInput {
  return {
    continent: query.continent,
    country: query.country ? { equals: query.country, mode: 'insensitive' } : undefined,
    teachingLanguage: query.language ? { equals: query.language, mode: 'insensitive' } : undefined,
    minEnglish: query.maxEnglish !== undefined ? { lte: query.maxEnglish } : undefined,
    monthlyCost: query.maxMonthlyCost !== undefined ? { lte: query.maxMonthlyCost } : undefined,
    fields: query.field ? { has: query.field } : undefined,
    OR: query.search
      ? [
          { name: { contains: query.search, mode: 'insensitive' } },
          { city: { contains: query.search, mode: 'insensitive' } },
        ]
      : undefined,
  };
}

/** Liste paginée et filtrée */
export async function listUniversities(query: UniversityQuery) {
  const where = buildWhere(query);
  const [items, total] = await prisma.$transaction([
    prisma.university.findMany({ where, orderBy: { name: 'asc' }, ...toSkipTake(query) }),
    prisma.university.count({ where }),
  ]);
  return paginated(items, total, query);
}

/** Catalogue complet, photos comprises, pour le mode hors connexion du mobile */
export function getCatalog() {
  return prisma.university.findMany({
    orderBy: { name: 'asc' },
    include: { photos: { orderBy: photoOrder } },
  });
}

/** Fiche complète d'une université */
export async function getUniversity(id: string) {
  const university = await prisma.university.findUnique({
    where: { id },
    include: { photos: { orderBy: photoOrder } },
  });
  if (!university) {
    throw notFound('UNIVERSITY_NOT_FOUND', 'Université introuvable');
  }
  return university;
}

/** Sépare les photos du reste des champs */
function splitPhotos(body: UniversityBody) {
  const { photos, ...data } = body;
  return { photos, data };
}

export function createUniversity(body: UniversityBody) {
  const { photos, data } = splitPhotos(body);
  return prisma.university.create({
    data: { ...data, photos: { create: photos } },
    include: { photos: true },
  });
}

/** Remplace la fiche entière, photos comprises */
export async function updateUniversity(id: string, body: UniversityBody) {
  await getUniversity(id);
  const { photos, data } = splitPhotos(body);
  return prisma.university.update({
    where: { id },
    data: { ...data, photos: { deleteMany: {}, create: photos } },
    include: { photos: true },
  });
}

export async function deleteUniversity(id: string): Promise<void> {
  await getUniversity(id);
  await prisma.university.delete({ where: { id } });
}
