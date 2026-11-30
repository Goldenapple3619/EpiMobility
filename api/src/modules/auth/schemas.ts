import { z } from 'zod';

export const loginBodySchema = z.object({
  email: z.email('Adresse email invalide').toLowerCase(),
  password: z.string().min(1, 'Mot de passe requis'),
  /** Le mobile reçoit le token dans la réponse, le web reçoit un cookie */
  client: z.enum(['web', 'mobile']).default('web'),
});

export type LoginBody = z.infer<typeof loginBodySchema>;
