import { isEligible } from './eligibility';
import { obtainedRank } from './matching';
import type {
  AdmittedLists,
  EngineStudent,
  Explanation,
  Matching,
  PreparedInput,
  RejectedWish,
} from './types';

/** Explique pourquoi un vœu mieux classé n'a pas été obtenu */
export function explainRejection(
  student: EngineStudent,
  universityId: string,
  rank: number,
  input: PreparedInput,
  admitted: AdmittedLists,
): RejectedWish {
  const university = input.universities.get(universityId);
  if (!university || !isEligible(student, university)) {
    const required = university
      ? { minGpa: university.minGpa, minEnglish: university.minEnglish }
      : undefined;
    return { universityId, rank, reason: 'BELOW_UNIVERSITY_THRESHOLD', required };
  }
  const lowest = (admitted.get(universityId) ?? []).at(-1);
  const lowestAdmittedScore = lowest ? input.scores.get(lowest.id) : undefined;
  // Mieux classé que le dernier admis mais refusé : places prises à un tour précédent (Boston)
  const reason = lowest && input.compare(student, lowest) < 0 ? 'FILLED_EARLIER' : 'FULL';
  return { universityId, rank, reason, lowestAdmittedScore };
}

/** Explication complète du résultat d'un étudiant */
export function explainAssignment(
  student: EngineStudent,
  input: PreparedInput,
  matching: Matching,
  admitted: AdmittedLists,
): Explanation {
  const score = input.scores.get(student.id) ?? 0;
  const elimination = input.eliminations.get(student.id);
  if (elimination) {
    return { status: 'ELIMINATED', obtainedRank: null, score, rejectedWishes: [], elimination };
  }
  const rank = obtainedRank(student, matching.get(student.id) ?? null);
  const rejectedCount = rank === null ? student.wishes.length : rank - 1;
  const rejectedWishes = student.wishes
    .slice(0, rejectedCount)
    .map((universityId, index) =>
      explainRejection(student, universityId, index + 1, input, admitted),
    );
  return { status: rank ? 'ASSIGNED' : 'UNASSIGNED', obtainedRank: rank, score, rejectedWishes };
}
