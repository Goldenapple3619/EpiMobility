import { boston } from './boston';
import { explainAssignment } from './explain';
import { galeShapley } from './galeShapley';
import { buildAdmittedLists, obtainedRank } from './matching';
import { computeMetrics } from './metrics';
import { buildScoreMap, createComparator } from './ranking';
import { findElimination } from './score';
import { findBlockingPairs } from './stability';
import type {
  AdmittedLists,
  AllocationResult,
  Algorithm,
  AssignmentResult,
  Elimination,
  EngineInput,
  Matching,
  PreparedInput,
  RulesConfig,
} from './types';

/** Étudiants éliminés par un seuil de la configuration */
function findEliminations(input: EngineInput, rules: RulesConfig): Map<string, Elimination> {
  const eliminations = new Map<string, Elimination>();
  for (const student of input.students) {
    const elimination = findElimination(student, rules.criteria);
    if (elimination) {
      eliminations.set(student.id, elimination);
    }
  }
  return eliminations;
}

/** Prépare les données : tri stable, scores, éliminations, classement */
export function prepareInput(input: EngineInput, rules: RulesConfig): PreparedInput {
  const students = [...input.students].sort((a, b) => a.id.localeCompare(b.id));
  const eliminations = findEliminations(input, rules);
  const scores = buildScoreMap(students, rules);
  return {
    students,
    candidates: students.filter((student) => !eliminations.has(student.id)),
    universities: new Map(input.universities.map((university) => [university.id, university])),
    eliminations,
    scores,
    compare: createComparator(scores, rules.tieBreak),
  };
}

/** Lance l'algorithme demandé */
export function runAlgorithm(algorithm: Algorithm, input: PreparedInput): Matching {
  return algorithm === 'GALE_SHAPLEY' ? galeShapley(input) : boston(input);
}

/** Résultat détaillé de chaque étudiant */
function buildAssignments(
  input: PreparedInput,
  matching: Matching,
  admitted: AdmittedLists,
): AssignmentResult[] {
  return input.students.map((student) => {
    const universityId = matching.get(student.id) ?? null;
    return {
      studentId: student.id,
      universityId,
      wishRank: obtainedRank(student, universityId),
      score: input.scores.get(student.id) ?? 0,
      explanation: explainAssignment(student, input, matching, admitted),
    };
  });
}

/** Mesure la durée d'exécution d'une fonction, en millisecondes */
function measure<T>(run: () => T): { value: T; durationMs: number } {
  const start = performance.now();
  const value = run();
  return { value, durationMs: Math.round((performance.now() - start) * 1000) / 1000 };
}

/** Point d'entrée du moteur : affectation complète avec métriques et explications */
export function runAllocation(
  input: EngineInput,
  rules: RulesConfig,
  algorithm: Algorithm,
): AllocationResult {
  const prepared = prepareInput(input, rules);
  const { value: matching, durationMs } = measure(() => runAlgorithm(algorithm, prepared));
  const admitted = buildAdmittedLists(prepared.students, matching, prepared.compare);
  const blockingPairs = findBlockingPairs(prepared, matching, admitted);
  return {
    algorithm,
    assignments: buildAssignments(prepared, matching, admitted),
    metrics: computeMetrics(prepared.students, matching, blockingPairs.length),
    durationMs,
  };
}
