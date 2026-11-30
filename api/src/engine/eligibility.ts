import { readValue } from './score';
import { BUILTIN_KEYS, type EngineUniversity, type EngineStudent } from './types';

/** Vérifie les conditions d'accès propres à la université (GPA et anglais minimum) */
export function isEligible(student: EngineStudent, university: EngineUniversity): boolean {
  return (
    readValue(student, BUILTIN_KEYS.gpa) >= university.minGpa &&
    readValue(student, BUILTIN_KEYS.english) >= university.minEnglish
  );
}
