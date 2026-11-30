import { z } from 'zod';
import { paginationSchema } from '../../lib/pagination';

export const idParamsSchema = z.object({ id: z.uuid() });

export const studentQuerySchema = paginationSchema.extend({
  search: z.string().trim().min(1).optional(),
});

/** Valeurs de critères ajoutés : { "projetPerso": 12 } */
export const attributesBodySchema = z.record(z.string(), z.number());

export type StudentQuery = z.infer<typeof studentQuerySchema>;
