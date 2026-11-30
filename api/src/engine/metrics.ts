import { obtainedRank } from './matching';
import type { EngineStudent, Matching, Metrics } from './types';

/** Arrondi à 4 décimales */
function round4(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

/** Rangs obtenus par les étudiants affectés */
function collectRanks(students: EngineStudent[], matching: Matching): number[] {
  return students
    .map((student) => obtainedRank(student, matching.get(student.id) ?? null))
    .filter((rank): rank is number => rank !== null);
}

/** Moyenne d'une liste de nombres (null si vide) */
function average(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }
  return round4(values.reduce((sum, value) => sum + value, 0) / values.length);
}

/** Indicateurs du comparatif : 1ers vœux, non-affectés, rang moyen, stabilité */
export function computeMetrics(
  students: EngineStudent[],
  matching: Matching,
  blockingPairs: number,
): Metrics {
  const ranks = collectRanks(students, matching);
  const total = students.length;
  return {
    studentCount: total,
    assignedCount: ranks.length,
    firstWishRate: total ? round4(ranks.filter((rank) => rank === 1).length / total) : 0,
    unassignedRate: total ? round4((total - ranks.length) / total) : 0,
    averageRank: average(ranks),
    blockingPairs,
    stable: blockingPairs === 0,
  };
}
