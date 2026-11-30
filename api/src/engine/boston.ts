import { isEligible } from './eligibility';
import { createEmptyMatching } from './matching';
import type { EngineStudent, Matching, PreparedInput } from './types';

/** Candidats encore libres qui demandent chaque université à ce tour */
function collectApplicants(
  input: PreparedInput,
  matching: Matching,
  round: number,
): Map<string, EngineStudent[]> {
  const applicants = new Map<string, EngineStudent[]>();
  for (const student of input.candidates) {
    const universityId = student.wishes[round];
    const university = universityId ? input.universities.get(universityId) : undefined;
    if (matching.get(student.id) === null && university && isEligible(student, university)) {
      const list = applicants.get(university.id) ?? [];
      list.push(student);
      applicants.set(university.id, list);
    }
  }
  return applicants;
}

/** Admet définitivement les meilleurs candidats dans les places restantes */
function admitBest(
  input: PreparedInput,
  applicants: Map<string, EngineStudent[]>,
  remainingSeats: Map<string, number>,
  matching: Matching,
): void {
  applicants.forEach((list, universityId) => {
    const seats = remainingSeats.get(universityId) ?? 0;
    const admitted = list.sort(input.compare).slice(0, seats);
    admitted.forEach((student) => matching.set(student.id, universityId));
    remainingSeats.set(universityId, seats - admitted.length);
  });
}

/** Nombre maximum de vœux parmi les candidats */
function maxWishCount(students: EngineStudent[]): number {
  return students.reduce((max, student) => Math.max(max, student.wishes.length), 0);
}

/**
 * Mécanisme de Boston (« acceptation immédiate »).
 * Tour 1 : tous les 1ers vœux sont traités et les admissions sont définitives.
 * Tour 2 : les 2es vœux des non-affectés, dans les places restantes, etc.
 * Favorise les premiers vœux mais n'est pas stable.
 */
export function boston(input: PreparedInput): Matching {
  const matching = createEmptyMatching(input.students);
  const remainingSeats = new Map([...input.universities.values()].map((d) => [d.id, d.seats]));
  const rounds = maxWishCount(input.candidates);

  for (let round = 0; round < rounds; round += 1) {
    const applicants = collectApplicants(input, matching, round);
    admitBest(input, applicants, remainingSeats, matching);
  }
  return matching;
}
