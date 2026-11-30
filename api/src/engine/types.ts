export type Algorithm = 'GALE_SHAPLEY' | 'BOSTON';

/** Clés des critères toujours présents */
export const BUILTIN_KEYS = {
  gpa: 'gpa',
  english: 'english',
  associative: 'associative',
} as const;

export interface EngineStudent {
  id: string;
  /** Valeur de chaque critère, par clé : { gpa: 3.4, english: 820, ... } */
  values: Record<string, number>;
  /** Identifiants des universités, du 1er au dernier vœu */
  wishes: string[];
}

export interface EngineUniversity {
  id: string;
  seats: number;
  minGpa: number;
  minEnglish: number;
}

export interface EngineInput {
  students: EngineStudent[];
  universities: EngineUniversity[];
}

export interface CriterionRule {
  key: string;
  weight: number;
  /** Bornes utilisées pour ramener la valeur entre 0 et 1 */
  min: number;
  max: number;
  /** Seuil éliminatoire : en dessous, l'étudiant n'est pas affecté */
  threshold?: number;
}

export interface BonusRule {
  key: string;
  atLeast: number;
  points: number;
}

export interface RulesConfig {
  criteria: CriterionRule[];
  bonuses: BonusRule[];
  /** Critères de départage en cas d'égalité de score, par ordre de priorité */
  tieBreak: string[];
}

export type Comparator = (a: EngineStudent, b: EngineStudent) => number;

/** studentId -> universitéId (null si non affecté) */
export type Matching = Map<string, string | null>;

/** universitéId -> étudiants admis, du meilleur au moins bon */
export type AdmittedLists = Map<string, EngineStudent[]>;

export interface Elimination {
  key: string;
  value: number;
  threshold: number;
}

export interface PreparedInput {
  students: EngineStudent[];
  candidates: EngineStudent[];
  universities: Map<string, EngineUniversity>;
  eliminations: Map<string, Elimination>;
  scores: Map<string, number>;
  compare: Comparator;
}

export type RejectionReason = 'BELOW_UNIVERSITY_THRESHOLD' | 'FULL' | 'FILLED_EARLIER';

export interface RejectedWish {
  universityId: string;
  rank: number;
  reason: RejectionReason;
  lowestAdmittedScore?: number;
  required?: { minGpa: number; minEnglish: number };
}

export interface Explanation {
  status: 'ASSIGNED' | 'UNASSIGNED' | 'ELIMINATED';
  obtainedRank: number | null;
  score: number;
  rejectedWishes: RejectedWish[];
  elimination?: Elimination;
}

export interface AssignmentResult {
  studentId: string;
  universityId: string | null;
  wishRank: number | null;
  score: number;
  explanation: Explanation;
}

export interface BlockingPair {
  studentId: string;
  universityId: string;
}

export interface Metrics {
  studentCount: number;
  assignedCount: number;
  firstWishRate: number;
  unassignedRate: number;
  averageRank: number | null;
  blockingPairs: number;
  stable: boolean;
}

export interface AllocationResult {
  algorithm: Algorithm;
  assignments: AssignmentResult[];
  metrics: Metrics;
  durationMs: number;
}
