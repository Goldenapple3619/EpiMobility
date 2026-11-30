import { describe, expect, it } from 'vitest';
import { computeScore, findElimination, normalize } from '../../src/engine/score';
import { DEFAULT_RULES, student } from '../fixtures';

describe('normalize', () => {
  it('ramène la valeur entre 0 et 1', () => {
    expect(normalize(2, 0, 4)).toBe(0.5);
    expect(normalize(5, 0, 4)).toBe(1);
    expect(normalize(-1, 0, 4)).toBe(0);
  });

  it('renvoie 0 si les bornes sont invalides', () => {
    expect(normalize(2, 4, 4)).toBe(0);
  });
});

describe('computeScore', () => {
  it('applique les pondérations', () => {
    const score = computeScore(student('a', 4, [], 990), DEFAULT_RULES);
    expect(score).toBe(0.9);
  });

  it('ajoute les bonus quand le seuil est atteint', () => {
    const rules = { ...DEFAULT_RULES, bonuses: [{ key: 'gpa', atLeast: 3.5, points: 0.1 }] };
    expect(computeScore(student('a', 4, [], 990), rules)).toBe(1);
    expect(computeScore(student('b', 3, [], 990), rules)).toBe(0.75);
  });

  it('accepte un critère ajouté sans code', () => {
    const rules = {
      ...DEFAULT_RULES,
      criteria: [{ key: 'projetPerso', weight: 1, min: 0, max: 20 }],
    };
    const withProject = { ...student('a', 3, []), values: { projetPerso: 10 } };
    expect(computeScore(withProject, rules)).toBe(0.5);
  });
});

describe('findElimination', () => {
  it('élimine sous le seuil', () => {
    const criteria = [{ key: 'english', weight: 1, min: 0, max: 990, threshold: 500 }];
    expect(findElimination(student('a', 3, [], 400), criteria)).toEqual({
      key: 'english',
      value: 400,
      threshold: 500,
    });
    expect(findElimination(student('b', 3, [], 600), criteria)).toBeUndefined();
  });
});
