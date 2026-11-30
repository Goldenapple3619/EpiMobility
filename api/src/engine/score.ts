import type { BonusRule, CriterionRule, Elimination, EngineStudent, RulesConfig } from './types';

/** Valeur d'un critère pour un étudiant (0 si absente) */
export function readValue(student: EngineStudent, key: string): number {
  return student.values[key] ?? 0;
}

/** Ramène une valeur entre 0 et 1 selon les bornes du critère */
export function normalize(value: number, min: number, max: number): number {
  if (max <= min) {
    return 0;
  }
  const ratio = (value - min) / (max - min);
  return Math.min(1, Math.max(0, ratio));
}

/** Somme pondérée des critères normalisés */
export function computeWeightedSum(student: EngineStudent, criteria: CriterionRule[]): number {
  return criteria.reduce(
    (sum, rule) => sum + rule.weight * normalize(readValue(student, rule.key), rule.min, rule.max),
    0,
  );
}

/** Total des bonus obtenus */
export function computeBonus(student: EngineStudent, bonuses: BonusRule[]): number {
  return bonuses.reduce(
    (sum, bonus) => (readValue(student, bonus.key) >= bonus.atLeast ? sum + bonus.points : sum),
    0,
  );
}

/** Arrondi à 4 décimales, pour des scores lisibles et stables */
export function roundScore(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

/** Score final d'un étudiant */
export function computeScore(student: EngineStudent, rules: RulesConfig): number {
  return roundScore(
    computeWeightedSum(student, rules.criteria) + computeBonus(student, rules.bonuses),
  );
}

/** Premier seuil éliminatoire non atteint, s'il y en a un */
export function findElimination(
  student: EngineStudent,
  criteria: CriterionRule[],
): Elimination | undefined {
  for (const rule of criteria) {
    const value = readValue(student, rule.key);
    if (rule.threshold !== undefined && value < rule.threshold) {
      return { key: rule.key, value, threshold: rule.threshold };
    }
  }
  return undefined;
}
