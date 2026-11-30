import { toToeicEquivalent } from '../../lib/english';
import { prisma } from '../../lib/prisma';

const TOP_UNIVERSITIES = 10;

/** Tranches d'anglais (équivalent TOEIC), alignées sur les niveaux CECRL */
export const ENGLISH_BANDS = [
  { label: '< B1 (< 550)', max: 550 },
  { label: 'B1 (550-784)', max: 785 },
  { label: 'B2 (785-944)', max: 945 },
  { label: 'C1+ (≥ 945)', max: Infinity },
] as const;

/** Tranches de GPA */
export const GPA_BANDS = [
  { label: '< 2.5', max: 2.5 },
  { label: '2.5-2.99', max: 3 },
  { label: '3.0-3.49', max: 3.5 },
  { label: '≥ 3.5', max: Infinity },
] as const;

/** Compte les valeurs par tranche */
export function countByBand(
  values: number[],
  bands: ReadonlyArray<{ label: string; max: number }>,
) {
  return bands.map((band, index) => {
    const min = index === 0 ? -Infinity : (bands[index - 1]?.max ?? -Infinity);
    return { label: band.label, count: values.filter((v) => v >= min && v < band.max).length };
  });
}

/** Nombre de 1ers vœux par université */
async function countFirstWishes(): Promise<Map<string, number>> {
  const groups = await prisma.wish.groupBy({
    by: ['universityId'],
    where: { rank: 1 },
    _count: { _all: true },
  });
  return new Map(groups.map((group) => [group.universityId, group._count._all]));
}

/** Tension par université : 1ers vœux rapportés aux places */
async function getDemand() {
  const [firstWishes, universities] = await Promise.all([
    countFirstWishes(),
    prisma.university.findMany({ select: { id: true, name: true, continent: true, seats: true } }),
  ]);
  return universities.map((university) => {
    const wishes = firstWishes.get(university.id) ?? 0;
    const ratio = university.seats ? Math.round((wishes / university.seats) * 100) / 100 : null;
    return { ...university, firstWishes: wishes, demandRatio: ratio };
  });
}

type Demand = Awaited<ReturnType<typeof getDemand>>;

/** Demande et places par continent */
function groupByContinent(demand: Demand) {
  const byContinent = new Map<string, { continent: string; seats: number; firstWishes: number }>();
  for (const item of demand) {
    const entry = byContinent.get(item.continent) ?? {
      continent: item.continent,
      seats: 0,
      firstWishes: 0,
    };
    entry.seats += item.seats;
    entry.firstWishes += item.firstWishes;
    byContinent.set(item.continent, entry);
  }
  return [...byContinent.values()].sort((a, b) => a.continent.localeCompare(b.continent));
}

/** Répartition des niveaux de la cohorte */
async function getCohortDistribution() {
  const students = await prisma.student.findMany({
    select: { gpa: true, englishTest: true, englishScore: true },
  });
  const english = students.map((s) => toToeicEquivalent(s.englishTest, s.englishScore));
  return {
    gpa: countByBand(
      students.map((s) => s.gpa),
      GPA_BANDS,
    ),
    english: countByBand(english, ENGLISH_BANDS),
  };
}

/** Simulation publiée (métriques visibles par les étudiants) */
function getPublishedSimulation() {
  return prisma.simulation.findFirst({
    where: { published: true },
    select: { id: true, algorithm: true, metrics: true, publishedAt: true, rulesetId: true },
  });
}

/** Chiffres clés du tableau de bord admin */
export async function getStats() {
  const [students, seats, simulations, demand, cohort, published] = await Promise.all([
    prisma.student.count(),
    prisma.university.aggregate({ _sum: { seats: true } }),
    prisma.simulation.count(),
    getDemand(),
    getCohortDistribution(),
    getPublishedSimulation(),
  ]);
  const mostWanted = [...demand]
    .sort((a, b) => b.firstWishes - a.firstWishes)
    .slice(0, TOP_UNIVERSITIES);
  return {
    students,
    universities: demand.length,
    totalSeats: seats._sum.seats ?? 0,
    simulations,
    oversubscribedUniversities: demand.filter((d) => d.firstWishes > d.seats).length,
    mostWanted,
    byContinent: groupByContinent(demand),
    cohort,
    published,
  };
}
