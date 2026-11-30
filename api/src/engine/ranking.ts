import { computeScore, readValue } from './score';
import type { Comparator, EngineStudent, RulesConfig } from './types';

/** Calcule le score de chaque étudiant */
export function buildScoreMap(students: EngineStudent[], rules: RulesConfig): Map<string, number> {
  return new Map(students.map((student) => [student.id, computeScore(student, rules)]));
}

/** Départage deux étudiants à égalité de score, critère par critère */
export function compareTieBreak(a: EngineStudent, b: EngineStudent, tieBreak: string[]): number {
  for (const key of tieBreak) {
    const diff = readValue(b, key) - readValue(a, key);
    if (diff !== 0) {
      return diff;
    }
  }
  return a.id.localeCompare(b.id);
}

/**
 * Crée la fonction de classement : négatif si `a` passe avant `b`.
 * Ordre total (score, puis départage, puis id) : le résultat est toujours reproductible.
 */
export function createComparator(scores: Map<string, number>, tieBreak: string[]): Comparator {
  return (a, b) => {
    const diff = (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0);
    return diff !== 0 ? diff : compareTieBreak(a, b, tieBreak);
  };
}
