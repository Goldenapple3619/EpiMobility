import { FIRST_NAMES, LAST_NAMES } from './names';
import {
  clamp,
  createRng,
  nextNormal,
  roundToStep,
  sampleWithoutReplacement,
  type Rng,
} from './random';
import { toToeicEquivalent } from '../lib/english';
import { SCENARIOS, type Scenario, type ScenarioParams } from './scenarios';

export const WISH_COUNT = 5;

/**
 * Attrait relatif d'une université dont l'étudiant n'atteint pas les seuils.
 * Un étudiant vise surtout ce qui lui est accessible, avec quelques vœux ambitieux.
 */
export const AMBITION_FACTOR = 0.2;

export interface UniversityThresholds {
  minGpa: number;
  minEnglish: number;
}

export interface ExtraAttribute {
  key: string;
  min: number;
  max: number;
}

export interface GeneratorOptions {
  seed: number;
  count: number;
  scenario: Scenario;
  /** Clés stables des universités (slugs), pour une génération identique partout */
  universityKeys: string[];
  /** Seuils de chaque université (même ordre que universitéKeys), pour des vœux réalistes */
  universityThresholds?: UniversityThresholds[];
  extraAttributes?: ExtraAttribute[];
}

export interface GeneratedStudent {
  firstName: string;
  lastName: string;
  email: string;
  gpa: number;
  englishTest: 'TOEIC' | 'IELTS';
  englishScore: number;
  associativeScore: number;
  attributes: Record<string, number>;
  /** Clés des universités, du 1er au 5e vœu */
  wishes: string[];
}

/** Élément d'une liste tiré au hasard */
function pickOne<T>(rng: Rng, items: T[]): T {
  return items[Math.floor(rng() * items.length)] as T;
}

/** GPA sur 4, distribution centrée sur 3.0 */
export function generateGpa(rng: Rng): number {
  return roundToStep(clamp(nextNormal(rng, 3.0, 0.45), 1.5, 4.0), 0.01);
}

/** Score d'anglais : 70 % TOEIC, 30 % IELTS */
export function generateEnglish(
  rng: Rng,
  params: ScenarioParams,
): Pick<GeneratedStudent, 'englishTest' | 'englishScore'> {
  if (rng() < 0.7) {
    const score = roundToStep(clamp(nextNormal(rng, params.toeicMean, 110), 300, 990), 5);
    return { englishTest: 'TOEIC', englishScore: score };
  }
  const band = roundToStep(clamp(nextNormal(rng, params.ieltsMean, 0.8), 4, 9), 0.5);
  return { englishTest: 'IELTS', englishScore: band };
}

/** Score de vie associative sur 10, la majorité des étudiants peu engagés */
export function generateAssociative(rng: Rng): number {
  return roundToStep(clamp(nextNormal(rng, 4, 2.5), 0, 10), 0.1);
}

/** Valeurs des critères ajoutés par l'admin, uniformes entre leurs bornes */
export function generateAttributes(rng: Rng, extras: ExtraAttribute[]): Record<string, number> {
  return Object.fromEntries(
    extras.map((extra) => [
      extra.key,
      roundToStep(extra.min + rng() * (extra.max - extra.min), 0.01),
    ]),
  );
}

/** Attractivité de chaque université : quelques-unes très demandées */
export function buildPopularity(rng: Rng, count: number, params: ScenarioParams): number[] {
  return Array.from({ length: count }, () => {
    const base = 0.5 + rng();
    return rng() < params.hotShare ? base * params.hotMultiplier : base;
  });
}

/** 5 vœux distincts, tirés selon l'attractivité */
export function pickWishes(rng: Rng, keys: string[], popularity: number[]): string[] {
  return sampleWithoutReplacement(rng, popularity, WISH_COUNT).map(
    (index) => keys[index] as string,
  );
}

/** Attractivité vue par un étudiant : les universités hors de portée sont moins choisies */
export function personalWeights(
  popularity: number[],
  profile: Pick<GeneratedStudent, 'gpa' | 'englishTest' | 'englishScore'>,
  thresholds?: UniversityThresholds[],
): number[] {
  if (!thresholds) {
    return popularity;
  }
  const english = toToeicEquivalent(profile.englishTest, profile.englishScore);
  return popularity.map((weight, index) => {
    const t = thresholds[index];
    const reachable = !t || (profile.gpa >= t.minGpa && english >= t.minEnglish);
    return reachable ? weight : weight * AMBITION_FACTOR;
  });
}

/** Email fictif sur un domaine réservé aux tests (.test) */
export function buildEmail(index: number): string {
  return `etudiant${String(index + 1).padStart(4, '0')}@ecole.test`;
}

/** Génère un étudiant complet */
function generateStudent(
  rng: Rng,
  index: number,
  params: ScenarioParams,
  popularity: number[],
  options: GeneratorOptions,
): GeneratedStudent {
  const firstName = pickOne(rng, FIRST_NAMES);
  const lastName = pickOne(rng, LAST_NAMES);
  const profile = { gpa: generateGpa(rng), ...generateEnglish(rng, params) };
  const weights = personalWeights(popularity, profile, options.universityThresholds);
  return {
    firstName,
    lastName,
    email: buildEmail(index),
    ...profile,
    associativeScore: generateAssociative(rng),
    attributes: generateAttributes(rng, options.extraAttributes ?? []),
    wishes: pickWishes(rng, options.universityKeys, weights),
  };
}

/** Génère la cohorte. Même seed et mêmes options = exactement les mêmes étudiants. */
export function generateStudents(options: GeneratorOptions): GeneratedStudent[] {
  if (options.universityKeys.length < WISH_COUNT) {
    throw new Error(`Il faut au moins ${WISH_COUNT} universités pour générer des vœux`);
  }
  const rng = createRng(options.seed);
  const params = SCENARIOS[options.scenario];
  const popularity = buildPopularity(rng, options.universityKeys.length, params);
  return Array.from({ length: options.count }, (_, index) =>
    generateStudent(rng, index, params, popularity, options),
  );
}
