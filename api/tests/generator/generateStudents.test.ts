import { describe, expect, it } from 'vitest';
import { generateStudents, WISH_COUNT } from '../../src/generator/generateStudents';

const keys = Array.from({ length: 20 }, (_, index) => `dest-${index}`);
const options = { seed: 42, count: 200, scenario: 'BALANCED' as const, universityKeys: keys };

describe('generateStudents', () => {
  it('même seed = mêmes étudiants', () => {
    expect(generateStudents(options)).toEqual(generateStudents(options));
  });

  it('seed différente = étudiants différents', () => {
    expect(generateStudents({ ...options, seed: 43 })).not.toEqual(generateStudents(options));
  });

  it('chaque étudiant a 5 vœux distincts', () => {
    for (const student of generateStudents(options)) {
      expect(student.wishes).toHaveLength(WISH_COUNT);
      expect(new Set(student.wishes).size).toBe(WISH_COUNT);
    }
  });

  it('les valeurs restent dans des bornes réalistes', () => {
    for (const student of generateStudents(options)) {
      expect(student.gpa).toBeGreaterThanOrEqual(1.5);
      expect(student.gpa).toBeLessThanOrEqual(4);
      expect(student.associativeScore).toBeLessThanOrEqual(10);
    }
  });

  it('le scénario anglais faible baisse le niveau moyen', () => {
    const average = (scenario: 'BALANCED' | 'WEAK_ENGLISH') => {
      const toeic = generateStudents({ ...options, scenario, count: 1000 })
        .filter((s) => s.englishTest === 'TOEIC')
        .map((s) => s.englishScore);
      return toeic.reduce((sum, value) => sum + value, 0) / toeic.length;
    };
    expect(average('WEAK_ENGLISH')).toBeLessThan(average('BALANCED') - 100);
  });

  it('génère les critères ajoutés par l’admin', () => {
    const [student] = generateStudents({
      ...options,
      extraAttributes: [{ key: 'absences', min: 0, max: 10 }],
    });
    expect(student?.attributes.absences).toBeGreaterThanOrEqual(0);
  });
});

describe('vœux réalistes', () => {
  const thresholds = keys.map((_, index) =>
    index < 10 ? { minGpa: 3.8, minEnglish: 950 } : { minGpa: 0, minEnglish: 0 },
  );

  it('un étudiant vise surtout les universités à sa portée', () => {
    const students = generateStudents({
      ...options,
      count: 500,
      universityThresholds: thresholds,
    });
    const hard = new Set(keys.slice(0, 10));
    const wishes = students.flatMap((s) => s.wishes);
    const hardShare = wishes.filter((w) => hard.has(w)).length / wishes.length;
    // Sans pondération ce serait ~50 % (10 universités sur 20)
    expect(hardShare).toBeLessThan(0.35);
  });

  it('reste reproductible avec les seuils', () => {
    const withThresholds = { ...options, universityThresholds: thresholds };
    expect(generateStudents(withThresholds)).toEqual(generateStudents(withThresholds));
  });
});
