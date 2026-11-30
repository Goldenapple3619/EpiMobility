import type { Prisma } from '@prisma/client';
import { badRequest, notFound } from '../../lib/httpError';
import { paginated, toSkipTake } from '../../lib/pagination';
import { prisma } from '../../lib/prisma';
import type { StudentQuery } from './schemas';

/** Recherche par nom, prénom ou email */
function buildWhere(query: StudentQuery): Prisma.StudentWhereInput {
  if (!query.search) {
    return {};
  }
  const contains = { contains: query.search, mode: 'insensitive' } as const;
  return { OR: [{ firstName: contains }, { lastName: contains }, { user: { email: contains } }] };
}

export async function listStudents(query: StudentQuery) {
  const where = buildWhere(query);
  const [items, total] = await prisma.$transaction([
    prisma.student.findMany({
      where,
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      include: { user: { select: { email: true } } },
      ...toSkipTake(query),
    }),
    prisma.student.count({ where }),
  ]);
  return paginated(items, total, query);
}

export async function getStudent(id: string) {
  const student = await prisma.student.findUnique({
    where: { id },
    include: {
      user: { select: { email: true } },
      wishes: { orderBy: { rank: 'asc' }, include: { university: { select: { name: true } } } },
    },
  });
  if (!student) {
    throw notFound('STUDENT_NOT_FOUND', 'Étudiant introuvable');
  }
  return student;
}

/** Vérifie que chaque clé correspond à un critère ajouté par l'admin */
async function assertAttributeKeys(keys: string[]): Promise<void> {
  const found = await prisma.criterion.count({ where: { key: { in: keys }, source: 'ATTRIBUTE' } });
  if (found !== keys.length) {
    throw badRequest('UNKNOWN_CRITERION', 'Une ou plusieurs clés ne sont pas des critères ajoutés');
  }
}

/** Met à jour les valeurs des critères ajoutés (fusion avec les valeurs existantes) */
export async function updateStudentAttributes(id: string, values: Record<string, number>) {
  const student = await getStudent(id);
  await assertAttributeKeys(Object.keys(values));
  const current = (student.attributes ?? {}) as Record<string, number>;
  return prisma.student.update({ where: { id }, data: { attributes: { ...current, ...values } } });
}
