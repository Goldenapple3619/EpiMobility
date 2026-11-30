import realUniversities from '../prisma/data/universities.json';
import type { EngineUniversity, EngineInput, EngineStudent, RulesConfig } from '../src/engine';
import { generateStudents } from '../src/generator/generateStudents';
import { createRng } from '../src/generator/random';
import type { Scenario } from '../src/generator/scenarios';
import { toToeicEquivalent } from '../src/lib/english';

/** Règles proches de la configuration par défaut */
export const DEFAULT_RULES: RulesConfig = {
  criteria: [
    { key: 'gpa', weight: 0.6, min: 0, max: 4 },
    { key: 'english', weight: 0.3, min: 0, max: 990 },
    { key: 'associative', weight: 0.1, min: 0, max: 10 },
  ],
  bonuses: [],
  tieBreak: ['gpa'],
};

/** Étudiant du moteur écrit à la main */
export function student(id: string, gpa: number, wishes: string[], english = 900): EngineStudent {
  return { id, values: { gpa, english, associative: 0 }, wishes };
}

/** Université du moteur écrite à la main */
export function university(
  id: string,
  seats: number,
  minGpa = 0,
  minEnglish = 0,
): EngineUniversity {
  return { id, seats, minGpa, minEnglish };
}

/** 100 universités fictives, ~1000 places au total, seuils variés */
export function buildUniversities(count = 100, seed = 7): EngineUniversity[] {
  const rng = createRng(seed);
  return Array.from({ length: count }, (_, index) => ({
    id: `dest-${String(index).padStart(3, '0')}`,
    seats: 5 + Math.floor(rng() * 11),
    minGpa: Math.round((2 + rng() * 1.2) * 100) / 100,
    minEnglish: 500 + Math.floor(rng() * 7) * 50,
  }));
}

/** Les 100 universités réelles du jeu de démo (identifiées par leur slug) */
export function loadRealUniversities(): EngineUniversity[] {
  return realUniversities.map((d) => ({
    id: d.slug,
    seats: d.seats,
    minGpa: d.minGpa,
    minEnglish: d.minEnglish,
  }));
}

/** Cohorte complète générée, prête pour le moteur */
export function buildCohort(
  count = 1000,
  scenario: Scenario = 'BALANCED',
  universities: EngineUniversity[] = buildUniversities(),
  seed = 42,
): EngineInput {
  const generated = generateStudents({
    seed,
    count,
    scenario,
    universityKeys: universities.map((d) => d.id),
    universityThresholds: universities,
  });
  const students = generated.map((g, index) => ({
    id: `student-${String(index).padStart(4, '0')}`,
    values: {
      gpa: g.gpa,
      english: toToeicEquivalent(g.englishTest, g.englishScore),
      associative: g.associativeScore,
    },
    wishes: g.wishes,
  }));
  return { students, universities };
}
