import { describe, expect, it } from 'vitest';
import {
  buildAdmittedLists,
  findBlockingPairs,
  prepareInput,
  runAllocation,
} from '../../src/engine';
import { buildCohort, DEFAULT_RULES, university, student } from '../fixtures';

describe('détection des paires bloquantes', () => {
  const input = {
    universities: [university('A', 1), university('B', 1)],
    students: [student('fort', 3.9, ['A', 'B']), student('faible', 3.0, ['A', 'B'])],
  };

  it('trouve la paire qui se préfère mutuellement', () => {
    const prepared = prepareInput(input, DEFAULT_RULES);
    // Affectation volontairement mauvaise : le plus faible a A, le plus fort a B
    const matching = new Map([
      ['fort', 'B'],
      ['faible', 'A'],
    ]);
    const admitted = buildAdmittedLists(prepared.students, matching, prepared.compare);
    expect(findBlockingPairs(prepared, matching, admitted)).toEqual([
      { studentId: 'fort', universityId: 'A' },
    ]);
  });

  it('ignore une université dont l’étudiant n’a pas le niveau', () => {
    const strict = { ...input, universities: [university('A', 1, 3.95), university('B', 1)] };
    const prepared = prepareInput(strict, DEFAULT_RULES);
    const matching = new Map<string, string | null>([
      ['fort', 'B'],
      ['faible', null],
    ]);
    const admitted = buildAdmittedLists(prepared.students, matching, prepared.compare);
    expect(findBlockingPairs(prepared, matching, admitted)).toEqual([]);
  });
});

describe.each(['OVERSUBSCRIBED', 'WEAK_ENGLISH'] as const)('scénario de tension %s', (scenario) => {
  const cohort = buildCohort(1000, scenario);

  it('Gale-Shapley reste stable', () => {
    expect(runAllocation(cohort, DEFAULT_RULES, 'GALE_SHAPLEY').metrics.stable).toBe(true);
  });

  it('Boston donne au moins autant de premiers vœux que Gale-Shapley', () => {
    const gs = runAllocation(cohort, DEFAULT_RULES, 'GALE_SHAPLEY').metrics;
    const boston = runAllocation(cohort, DEFAULT_RULES, 'BOSTON').metrics;
    expect(boston.firstWishRate).toBeGreaterThanOrEqual(gs.firstWishRate);
  });

  it('calcule 1000 étudiants en moins d’une seconde', () => {
    for (const algorithm of ['GALE_SHAPLEY', 'BOSTON'] as const) {
      expect(runAllocation(cohort, DEFAULT_RULES, algorithm).durationMs).toBeLessThan(1000);
    }
  });
});
