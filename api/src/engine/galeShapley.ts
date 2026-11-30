import { isEligible } from './eligibility';
import { createEmptyMatching, insertSorted } from './matching';
import type { Comparator, EngineStudent, Matching, PreparedInput } from './types';

/**
 * La université examine une candidature.
 * Renvoie l'étudiant rejeté (le candidat ou un admis évincé), ou null.
 */
export function proposeTo(
  held: EngineStudent[],
  seats: number,
  student: EngineStudent,
  compare: Comparator,
): EngineStudent | null {
  insertSorted(held, student, compare);
  return held.length > seats ? (held.pop() ?? null) : null;
}

/** Convertit les listes retenues par université en affectation finale */
function toMatching(students: EngineStudent[], held: Map<string, EngineStudent[]>): Matching {
  const matching = createEmptyMatching(students);
  held.forEach((list, universityId) => {
    list.forEach((student) => matching.set(student.id, universityId));
  });
  return matching;
}

/**
 * Mariage stable (Gale-Shapley, version « acceptation différée »).
 * Les étudiants proposent dans l'ordre de leurs vœux, les universités gardent
 * provisoirement les meilleurs candidats et peuvent les remplacer jusqu'à la fin.
 * Complexité : O(E × V × P), E étudiants, V vœux, P places par université.
 */
export function galeShapley(input: PreparedInput): Matching {
  const held = new Map<string, EngineStudent[]>();
  const nextWish = new Map<string, number>();
  const queue = [...input.candidates];

  while (queue.length > 0) {
    const student = queue.pop() as EngineStudent;
    const wishIndex = nextWish.get(student.id) ?? 0;
    const universityId = student.wishes[wishIndex];
    if (universityId === undefined) {
      continue;
    }
    nextWish.set(student.id, wishIndex + 1);
    const university = input.universities.get(universityId);
    if (!university || !isEligible(student, university)) {
      queue.push(student);
      continue;
    }
    const list = held.get(universityId) ?? [];
    held.set(universityId, list);
    const rejected = proposeTo(list, university.seats, student, input.compare);
    if (rejected) {
      queue.push(rejected);
    }
  }
  return toMatching(input.students, held);
}
