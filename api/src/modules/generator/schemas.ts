import { z } from 'zod';

export const generatorRunSchema = z.object({
  seed: z.number().int().min(0).default(42),
  count: z.number().int().min(1).max(5000).default(1000),
  scenario: z.enum(['BALANCED', 'OVERSUBSCRIBED', 'WEAK_ENGLISH']).default('BALANCED'),
});

export type GeneratorRun = z.infer<typeof generatorRunSchema>;
