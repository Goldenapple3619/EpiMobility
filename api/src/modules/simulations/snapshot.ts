import type { University, Prisma, Student, Wish } from '@prisma/client';
import {
  BUILTIN_KEYS,
  type EngineUniversity,
  type EngineInput,
  type EngineStudent,
} from '../../engine';
import { toToeicEquivalent } from '../../lib/english';
import { prisma } from '../../lib/prisma';

type StudentWithWishes = Student & { wishes: Wish[] };

/** Valeurs des critères ajoutés (seules les valeurs numériques sont gardées) */
function readAttributes(attributes: Prisma.JsonValue): Record<string, number> {
  if (!attributes || typeof attributes !== 'object' || Array.isArray(attributes)) {
    return {};
  }
  const entries = Object.entries(attributes).filter(([, value]) => typeof value === 'number');
  return Object.fromEntries(entries) as Record<string, number>;
}

/** Étudiant de la base -> étudiant du moteur */
export function toEngineStudent(student: StudentWithWishes): EngineStudent {
  return {
    id: student.id,
    values: {
      ...readAttributes(student.attributes),
      [BUILTIN_KEYS.gpa]: student.gpa,
      [BUILTIN_KEYS.english]: toToeicEquivalent(student.englishTest, student.englishScore),
      [BUILTIN_KEYS.associative]: student.associativeScore,
    },
    wishes: [...student.wishes].sort((a, b) => a.rank - b.rank).map((wish) => wish.universityId),
  };
}

/** Université de la base -> université du moteur */
export function toEngineUniversity(university: University): EngineUniversity {
  return {
    id: university.id,
    seats: university.seats,
    minGpa: university.minGpa,
    minEnglish: university.minEnglish,
  };
}

/** Photographie des données actuelles, stockée avec la simulation pour pouvoir la rejouer */
export async function loadEngineInput(): Promise<EngineInput> {
  const [students, universities] = await Promise.all([
    prisma.student.findMany({ include: { wishes: true } }),
    prisma.university.findMany(),
  ]);
  return {
    students: students.map(toEngineStudent),
    universities: universities.map(toEngineUniversity),
  };
}
