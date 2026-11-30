import type { Prisma } from '@prisma/client';

/** Convertit un objet en valeur JSON acceptée par Prisma (retire les `undefined`) */
export function toJsonValue(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}
