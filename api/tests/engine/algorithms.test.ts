import { describe, expect, it } from 'vitest';
import { runAllocation } from '../../src/engine';
import { buildCohort, DEFAULT_RULES, university, student } from '../fixtures';

const smallInput = {
  universities: [university('A', 1), university('B', 1)],
  students: [student('s1', 3.0, ['A', 'B']), student('s2', 3.5, ['B', 'A'])],
};

/** s1 vise A en 1er, s2 vise B en 1er : chacun a son premier vœu */
describe('cas simple', () => {
  it.each(['GALE_SHAPLEY', 'BOSTON'] as const)('%s donne à chacun son 1er vœu', (algorithm) => {
    const result = runAllocation(smallInput, DEFAULT_RULES, algorithm);
    expect(result.metrics.firstWishRate).toBe(1);
    expect(result.metrics.stable).toBe(true);
  });
});

/**
 * Cas classique : « moyen » vise B en 2e vœu, « faible » vise B en 1er.
 * Boston donne B à « faible » dès le tour 1, alors que « moyen » a un meilleur score.
 */
describe('différence entre les algorithmes', () => {
  const input = {
    universities: [university('A', 1), university('B', 1)],
    students: [
      student('fort', 3.9, ['A', 'B']),
      student('moyen', 3.5, ['A', 'B']),
      student('faible', 3.0, ['B', 'A']),
    ],
  };

  it('Gale-Shapley est stable : « moyen » obtient B', () => {
    const result = runAllocation(input, DEFAULT_RULES, 'GALE_SHAPLEY');
    const byStudent = new Map(result.assignments.map((a) => [a.studentId, a.universityId]));
    expect(byStudent.get('moyen')).toBe('B');
    expect(result.metrics.blockingPairs).toBe(0);
  });

  it('Boston est instable et l’explication le montre', () => {
    const result = runAllocation(input, DEFAULT_RULES, 'BOSTON');
    const moyen = result.assignments.find((a) => a.studentId === 'moyen');
    expect(moyen?.universityId).toBeNull();
    expect(result.metrics.blockingPairs).toBe(1);
    expect(moyen?.explanation.rejectedWishes[1]?.reason).toBe('FILLED_EARLIER');
  });
});

describe('seuils des universités', () => {
  it('refuse un étudiant sous le GPA minimum et explique pourquoi', () => {
    const input = {
      universities: [university('A', 5, 3.5), university('B', 5)],
      students: [student('s1', 3.0, ['A', 'B'])],
    };
    const [assignment] = runAllocation(input, DEFAULT_RULES, 'GALE_SHAPLEY').assignments;
    expect(assignment?.universityId).toBe('B');
    expect(assignment?.explanation.rejectedWishes[0]?.reason).toBe('BELOW_UNIVERSITY_THRESHOLD');
  });
});

describe('cohorte de 1000 étudiants', () => {
  const cohort = buildCohort();

  it('Gale-Shapley ne produit aucune paire bloquante', () => {
    expect(runAllocation(cohort, DEFAULT_RULES, 'GALE_SHAPLEY').metrics.blockingPairs).toBe(0);
  });

  it('aucune université ne dépasse ses places', () => {
    for (const algorithm of ['GALE_SHAPLEY', 'BOSTON'] as const) {
      const { assignments } = runAllocation(cohort, DEFAULT_RULES, algorithm);
      for (const dest of cohort.universities) {
        const count = assignments.filter((a) => a.universityId === dest.id).length;
        expect(count).toBeLessThanOrEqual(dest.seats);
      }
    }
  });

  it('rejouer donne exactement le même résultat', () => {
    const first = runAllocation(cohort, DEFAULT_RULES, 'GALE_SHAPLEY').assignments;
    const second = runAllocation(cohort, DEFAULT_RULES, 'GALE_SHAPLEY').assignments;
    expect(second).toEqual(first);
  });
});
