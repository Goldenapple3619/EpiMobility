import { z } from 'zod';
import { WISH_COUNT } from '../../generator/generateStudents';

export const wishesBodySchema = z.object({
  universityIds: z
    .array(z.uuid())
    .length(WISH_COUNT, `Il faut exactement ${WISH_COUNT} vœux`)
    .refine(
      (ids) => new Set(ids).size === ids.length,
      'Chaque université ne peut être choisie qu’une fois',
    ),
});

export const deviceBodySchema = z.object({
  token: z.string().min(1),
  platform: z.enum(['IOS', 'ANDROID']),
});

export type DeviceBody = z.infer<typeof deviceBodySchema>;
