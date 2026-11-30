import { z } from 'zod';

export const keyParamsSchema = z.object({ key: z.string().min(1) });

const boundsRefinement = (value: { min?: number; max?: number }) =>
  value.min === undefined || value.max === undefined || value.max > value.min;

export const criterionCreateSchema = z
  .object({
    key: z.string().regex(/^[a-z][a-zA-Z0-9]*$/, 'camelCase, ex : projetPerso'),
    label: z.string().min(1),
    min: z.number(),
    max: z.number(),
  })
  .refine(boundsRefinement, { message: 'max doit être supérieur à min', path: ['max'] });

export const criterionUpdateSchema = z
  .object({
    label: z.string().min(1).optional(),
    min: z.number().optional(),
    max: z.number().optional(),
  })
  .refine(boundsRefinement, { message: 'max doit être supérieur à min', path: ['max'] });

export type CriterionCreate = z.infer<typeof criterionCreateSchema>;
export type CriterionUpdate = z.infer<typeof criterionUpdateSchema>;
