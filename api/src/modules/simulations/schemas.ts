import { z } from 'zod';

export const idParamsSchema = z.object({ id: z.uuid() });

export const simulationRunSchema = z.object({
  rulesetId: z.uuid(),
  algorithm: z.enum(['GALE_SHAPLEY', 'BOSTON']),
});

export const whatIfBodySchema = z.object({ a: simulationRunSchema, b: simulationRunSchema });

export const compareQuerySchema = z.object({ a: z.uuid(), b: z.uuid() });

export const assignmentQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});

export type SimulationRun = z.infer<typeof simulationRunSchema>;
