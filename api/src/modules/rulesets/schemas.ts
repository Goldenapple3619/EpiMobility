import { z } from 'zod';

export const idParamsSchema = z.object({ id: z.uuid() });

const criterionRuleSchema = z.object({
  key: z.string().min(1),
  weight: z.number().min(0),
  /** Seuil éliminatoire optionnel */
  threshold: z.number().optional(),
});

const bonusRuleSchema = z.object({
  key: z.string().min(1),
  atLeast: z.number(),
  points: z.number(),
});

export const rulesInputSchema = z.object({
  criteria: z.array(criterionRuleSchema).min(1, 'Au moins un critère pondéré'),
  bonuses: z.array(bonusRuleSchema).default([]),
  tieBreak: z.array(z.string().min(1)).default([]),
});

export const rulesetBodySchema = z.object({
  name: z.string().min(1),
  rules: rulesInputSchema,
});

export type RulesInput = z.infer<typeof rulesInputSchema>;
export type RulesetBody = z.infer<typeof rulesetBodySchema>;
