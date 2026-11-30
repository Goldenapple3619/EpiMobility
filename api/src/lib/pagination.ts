import { z } from 'zod';

/** Paramètres de pagination communs à toutes les listes */
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type Pagination = z.infer<typeof paginationSchema>;

/** Convertit page/pageSize en skip/take pour Prisma */
export function toSkipTake({ page, pageSize }: Pagination): { skip: number; take: number } {
  return { skip: (page - 1) * pageSize, take: pageSize };
}

/** Réponse paginée standard */
export function paginated<T>(items: T[], total: number, { page, pageSize }: Pagination) {
  return { items, page, pageSize, total };
}
