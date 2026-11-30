import { isEligible } from './eligibility';
import type {
  AdmittedLists,
  BlockingPair,
  Comparator,
  EngineUniversity,
  EngineStudent,
  Matching,
  PreparedInput,
} from './types';

/** La université préférerait-elle cet étudiant à l'un de ses admis ? */
export function wouldAccept(
  university: EngineUniversity,
  student: EngineStudent,
  admitted: EngineStudent[],
  compare: Comparator,
): boolean {
  if (admitted.length < university.seats) {
    return true;
  }
  const lowest = admitted[admitted.length - 1];
  return lowest !== undefined && compare(student, lowest) < 0;
}

/** Vœux mieux classés que celui obtenu (tous si non affecté) */
function betterWishes(student: EngineStudent, matching: Matching): string[] {
  const assigned = matching.get(student.id);
  const limit = assigned ? student.wishes.indexOf(assigned) : student.wishes.length;
  return student.wishes.slice(0, limit);
}

/**
 * Paires bloquantes : un étudiant et une université qui se préfèrent mutuellement
 * à leur affectation actuelle. Zéro paire bloquante = affectation stable.
 */
export function findBlockingPairs(
  input: PreparedInput,
  matching: Matching,
  admitted: AdmittedLists,
): BlockingPair[] {
  const pairs: BlockingPair[] = [];
  for (const student of input.candidates) {
    for (const universityId of betterWishes(student, matching)) {
      const university = input.universities.get(universityId);
      if (
        university &&
        isEligible(student, university) &&
        wouldAccept(university, student, admitted.get(universityId) ?? [], input.compare)
      ) {
        pairs.push({ studentId: student.id, universityId });
      }
    }
  }
  return pairs;
}
