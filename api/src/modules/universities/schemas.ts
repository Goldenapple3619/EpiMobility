import { z } from 'zod';
import { paginationSchema } from '../../lib/pagination';

export const continentSchema = z.enum([
  'EUROPE',
  'ASIA',
  'AFRICA',
  'NORTH_AMERICA',
  'SOUTH_AMERICA',
  'OCEANIA',
]);

export const idParamsSchema = z.object({ id: z.uuid() });

/** Filtres de la carte et de la vue liste */
export const universityQuerySchema = paginationSchema.extend({
  continent: continentSchema.optional(),
  country: z.string().trim().min(1).optional(),
  language: z.string().trim().min(1).optional(),
  /** Domaine d'études proposé (ex : Informatique) */
  field: z.string().trim().min(1).optional(),
  /** Recherche libre sur le nom ou la ville */
  search: z.string().trim().min(1).optional(),
  /** Niveau d'anglais de l'étudiant : on garde les universités qui exigent au plus ce score */
  maxEnglish: z.coerce.number().int().min(0).max(990).optional(),
  maxMonthlyCost: z.coerce.number().int().min(0).optional(),
});

/** Rubriques de la fiche qu'une source peut couvrir */
export const SOURCE_TOPICS = [
  'identity',
  'description',
  'localLife',
  'costOfLiving',
  'photos',
] as const;

const sourceSchema = z.object({
  label: z.string().min(1),
  url: z.url(),
  /** Rubriques justifiées par cette source */
  covers: z.array(z.enum(SOURCE_TOPICS)).default([]),
});

const photoSchema = z.object({
  kind: z.enum(['CAMPUS', 'CITY']),
  url: z.url(),
  author: z.string().min(1),
  license: z.string().min(1),
  licenseUrl: z.url().nullable().optional(),
  sourceUrl: z.url().nullable().optional(),
  alt: z.string().min(1, 'Le texte alternatif est obligatoire'),
});

const costSchema = z.number().int().min(0).nullable().optional();

export const universityBodySchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/, 'Minuscules, chiffres et tirets uniquement'),
  name: z.string().min(1),
  city: z.string().min(1),
  country: z.string().min(1),
  continent: continentSchema,
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  description: z.string().min(1),
  fields: z.array(z.string().min(1)).default([]),
  teachingLanguage: z.string().min(1),
  localLife: z.string().default(''),
  housingCost: costSchema,
  foodCost: costSchema,
  transportCost: costSchema,
  monthlyCost: costSchema,
  seats: z.number().int().min(0),
  minGpa: z.number().min(0).max(4),
  minEnglish: z.number().int().min(0).max(990),
  duration: z.string().min(1),
  period: z.string().min(1),
  fees: z.string().nullable().optional(),
  sources: z.array(sourceSchema).min(1, 'Chaque donnée réelle doit être sourcée'),
  photos: z.array(photoSchema).default([]),
});

export type UniversityQuery = z.infer<typeof universityQuerySchema>;
export type UniversityBody = z.infer<typeof universityBodySchema>;
