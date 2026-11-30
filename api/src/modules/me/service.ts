import { badRequest, conflict, notFound } from '../../lib/httpError';
import { prisma } from '../../lib/prisma';
import type { DeviceBody } from './schemas';

/** Les résultats sont-ils publiés ? (les vœux sont alors verrouillés) */
export async function hasPublishedResults(): Promise<boolean> {
  return (await prisma.simulation.count({ where: { published: true } })) > 0;
}

/** Vœux de l'étudiant, dans l'ordre */
export function getWishes(studentId: string) {
  return prisma.wish.findMany({
    where: { studentId },
    orderBy: { rank: 'asc' },
    include: { university: { select: { id: true, name: true, city: true, country: true } } },
  });
}

/** Vérifie que toutes les universités existent ; l'erreur indique le vœu en cause */
async function assertUniversitiesExist(universityIds: string[]): Promise<void> {
  const found = await prisma.university.findMany({
    where: { id: { in: universityIds } },
    select: { id: true },
  });
  const known = new Set(found.map((university) => university.id));
  const details = universityIds
    .map((id, index) => ({ id, index }))
    .filter(({ id }) => !known.has(id))
    .map(({ index }) => ({ field: `universityIds.${index}`, message: 'Université introuvable' }));
  if (details.length > 0) {
    throw badRequest(
      'UNKNOWN_UNIVERSITY',
      'Une ou plusieurs universités sont introuvables',
      details,
    );
  }
}

/** Remplace les 5 vœux d'un coup (même endpoint pour le web et le mobile) */
export async function replaceWishes(studentId: string, universityIds: string[]) {
  if (await hasPublishedResults()) {
    throw conflict(
      'WISHES_LOCKED',
      'Les résultats sont publiés, les vœux ne sont plus modifiables',
    );
  }
  await assertUniversitiesExist(universityIds);
  await prisma.$transaction([
    prisma.wish.deleteMany({ where: { studentId } }),
    prisma.wish.createMany({
      data: universityIds.map((universityId, index) => ({
        studentId,
        universityId,
        rank: index + 1,
      })),
    }),
  ]);
  return getWishes(studentId);
}

/** Résultat publié de l'étudiant, avec son explication */
export async function getAssignment(studentId: string) {
  const assignment = await prisma.assignment.findFirst({
    where: { studentId, simulation: { published: true } },
    include: { university: { select: { id: true, name: true, city: true, country: true } } },
  });
  if (!assignment) {
    throw notFound('ASSIGNMENT_NOT_PUBLISHED', 'Les résultats ne sont pas encore publiés');
  }
  return assignment;
}

/** Enregistre (ou rattache) un appareil pour les notifications push */
export function registerDevice(userId: string, device: DeviceBody) {
  return prisma.device.upsert({
    where: { token: device.token },
    create: { ...device, userId },
    update: { userId, platform: device.platform },
  });
}
