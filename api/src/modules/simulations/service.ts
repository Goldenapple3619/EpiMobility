import type { Algorithm } from '@prisma/client';
import {
  runAllocation,
  type AllocationResult,
  type EngineInput,
  type Metrics,
  type RulesConfig,
} from '../../engine';
import { notFound } from '../../lib/httpError';
import { toJsonValue } from '../../lib/json';
import { paginated, toSkipTake, type Pagination } from '../../lib/pagination';
import { prisma } from '../../lib/prisma';
import { buildResultMessages, sendPushMessages } from '../../lib/push';
import { getRuleset } from '../rulesets/service';
import type { SimulationRun } from './schemas';
import { loadEngineInput } from './snapshot';

const summarySelect = {
  id: true,
  algorithm: true,
  rulesetId: true,
  metrics: true,
  durationMs: true,
  published: true,
  publishedAt: true,
  replayOfId: true,
  createdAt: true,
} as const;

export async function getSimulation(id: string) {
  const simulation = await prisma.simulation.findUnique({ where: { id }, select: summarySelect });
  if (!simulation) {
    throw notFound('SIMULATION_NOT_FOUND', 'Simulation introuvable');
  }
  return simulation;
}

export function listSimulations() {
  return prisma.simulation.findMany({ orderBy: { createdAt: 'desc' }, select: summarySelect });
}

/** Enregistre une simulation et le résultat de chaque étudiant */
async function saveSimulation(
  rulesetId: string,
  input: EngineInput,
  result: AllocationResult,
  replayOfId?: string,
) {
  const simulation = await prisma.simulation.create({
    data: {
      rulesetId,
      algorithm: result.algorithm,
      inputSnapshot: toJsonValue(input),
      metrics: toJsonValue(result.metrics),
      durationMs: result.durationMs,
      replayOfId,
    },
    select: summarySelect,
  });
  await prisma.assignment.createMany({
    data: result.assignments.map((assignment) => ({
      ...assignment,
      simulationId: simulation.id,
      explanation: toJsonValue(assignment.explanation),
    })),
  });
  return simulation;
}

/** Lance une simulation sur les données actuelles */
export async function runSimulation(rulesetId: string, algorithm: Algorithm) {
  const ruleset = await getRuleset(rulesetId);
  const input = await loadEngineInput();
  const result = runAllocation(input, ruleset.rules as unknown as RulesConfig, algorithm);
  return saveSimulation(ruleset.id, input, result);
}

/** Résultats paginés d'une simulation */
export async function listAssignments(simulationId: string, pagination: Pagination) {
  await getSimulation(simulationId);
  const where = { simulationId };
  const [items, total] = await prisma.$transaction([
    prisma.assignment.findMany({
      where,
      orderBy: { score: 'desc' },
      ...toSkipTake(pagination),
      include: { student: { select: { firstName: true, lastName: true } } },
    }),
    prisma.assignment.count({ where }),
  ]);
  return paginated(items, total, pagination);
}

/** studentId -> universitéId d'une simulation */
async function loadUniversitiesByStudent(
  simulationId: string,
): Promise<Map<string, string | null>> {
  const assignments = await prisma.assignment.findMany({
    where: { simulationId },
    select: { studentId: true, universityId: true },
  });
  return new Map(assignments.map((assignment) => [assignment.studentId, assignment.universityId]));
}

/** Nombre d'étudiants dont l'affectation diffère entre deux simulations */
export function countDifferences(
  a: Map<string, string | null>,
  b: Map<string, string | null>,
): number {
  const studentIds = new Set([...a.keys(), ...b.keys()]);
  return [...studentIds].filter((id) => a.get(id) !== b.get(id)).length;
}

const COMPARED_METRICS = [
  'firstWishRate',
  'unassignedRate',
  'averageRank',
  'blockingPairs',
] as const;

/** Écart b - a pour chaque indicateur chiffré (null si l'un des deux est absent) */
export function metricDeltas(a: Partial<Metrics>, b: Partial<Metrics>) {
  return Object.fromEntries(
    COMPARED_METRICS.map((key) => {
      const [va, vb] = [a[key], b[key]];
      const delta = typeof va === 'number' && typeof vb === 'number' ? vb - va : null;
      return [key, delta === null ? null : Math.round(delta * 10_000) / 10_000];
    }),
  );
}

/** Mode « et si » : deux simulations côte à côte */
export async function compareSimulations(aId: string, bId: string) {
  const [a, b, aMap, bMap] = await Promise.all([
    getSimulation(aId),
    getSimulation(bId),
    loadUniversitiesByStudent(aId),
    loadUniversitiesByStudent(bId),
  ]);
  return {
    a,
    b,
    changedStudents: countDifferences(aMap, bMap),
    deltas: metricDeltas(a.metrics as Partial<Metrics>, b.metrics as Partial<Metrics>),
  };
}

/** Mode « et si » en un appel : lance deux simulations sur les mêmes données et les compare */
export async function runWhatIf(a: SimulationRun, b: SimulationRun) {
  const first = await runSimulation(a.rulesetId, a.algorithm);
  const second = await runSimulation(b.rulesetId, b.algorithm);
  return compareSimulations(first.id, second.id);
}

/** Rejoue une simulation sur sa photographie d'origine et vérifie le résultat */
export async function replaySimulation(id: string) {
  await getSimulation(id);
  const original = await prisma.simulation.findUniqueOrThrow({
    where: { id },
    include: { ruleset: true },
  });
  const input = original.inputSnapshot as unknown as EngineInput;
  const rules = original.ruleset.rules as unknown as RulesConfig;
  const result = runAllocation(input, rules, original.algorithm);
  const replay = await saveSimulation(original.rulesetId, input, result, original.id);
  const changed = countDifferences(
    await loadUniversitiesByStudent(original.id),
    await loadUniversitiesByStudent(replay.id),
  );
  return { replay, identical: changed === 0 };
}

/** Tokens push des étudiants */
async function loadStudentDeviceTokens(): Promise<string[]> {
  const devices = await prisma.device.findMany({
    where: { user: { role: 'STUDENT' } },
    select: { token: true },
  });
  return devices.map((device) => device.token);
}

/** Publie une simulation (une seule publiée à la fois) puis notifie les étudiants */
export async function publishSimulation(id: string) {
  await getSimulation(id);
  await prisma.$transaction([
    prisma.simulation.updateMany({ where: { published: true }, data: { published: false } }),
    prisma.simulation.update({ where: { id }, data: { published: true, publishedAt: new Date() } }),
  ]);
  await sendPushMessages(buildResultMessages(await loadStudentDeviceTokens()));
  return getSimulation(id);
}
