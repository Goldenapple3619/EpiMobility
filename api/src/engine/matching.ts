import type { AdmittedLists, Comparator, EngineStudent, Matching } from './types';

/** Affectation vide : personne n'est affecté */
export function createEmptyMatching(students: EngineStudent[]): Matching {
  return new Map(students.map((student) => [student.id, null]));
}

/** Insère un étudiant dans une liste déjà triée, à sa place */
export function insertSorted(
  list: EngineStudent[],
  student: EngineStudent,
  compare: Comparator,
): void {
  const index = list.findIndex((other) => compare(student, other) < 0);
  if (index === -1) {
    list.push(student);
  } else {
    list.splice(index, 0, student);
  }
}

/** Regroupe les étudiants admis par université, du meilleur au moins bon */
export function buildAdmittedLists(
  students: EngineStudent[],
  matching: Matching,
  compare: Comparator,
): AdmittedLists {
  const admitted: AdmittedLists = new Map();
  for (const student of students) {
    const universityId = matching.get(student.id);
    if (universityId) {
      const list = admitted.get(universityId) ?? [];
      list.push(student);
      admitted.set(universityId, list);
    }
  }
  admitted.forEach((list) => list.sort(compare));
  return admitted;
}

/** Rang (1 à 5) du vœu obtenu, ou null */
export function obtainedRank(student: EngineStudent, universityId: string | null): number | null {
  if (!universityId) {
    return null;
  }
  return student.wishes.indexOf(universityId) + 1;
}
