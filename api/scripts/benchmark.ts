import { runAllocation, type Algorithm } from '../src/engine';
import { buildCohort, DEFAULT_RULES, loadRealUniversities } from '../tests/fixtures';
import type { Scenario } from '../src/generator/scenarios';

/**
 * Protocole du comparatif (voir docs/algorithms.md) :
 * - données : les 100 universités réelles du jeu de démo, 1000 étudiants générés (seed 42)
 * - règles : configuration par défaut (GPA 60 %, anglais 30 %, vie associative 10 %)
 * - 3 scénarios de tension ; temps = médiane de 21 exécutions, après 3 exécutions de chauffe
 * Usage : npm run bench            (tableau console)
 *         npm run bench -- --md    (tableau Markdown, pour la documentation)
 */
const ALGORITHMS: Algorithm[] = ['GALE_SHAPLEY', 'BOSTON'];
const SCENARIOS: Scenario[] = ['BALANCED', 'OVERSUBSCRIBED', 'WEAK_ENGLISH'];
const WARMUP = 3;
const RUNS = 21;

type Row = Record<string, string | number>;

/** Durée médiane sur plusieurs exécutions, en millisecondes */
function medianDuration(run: () => number): number {
  Array.from({ length: WARMUP }, run);
  const durations = Array.from({ length: RUNS }, run).sort((a, b) => a - b);
  return durations[Math.floor(RUNS / 2)] ?? 0;
}

/** Une ligne du comparatif */
function benchmarkRow(algorithm: Algorithm, scenario: Scenario): Row {
  const cohort = buildCohort(1000, scenario, loadRealUniversities());
  const { metrics } = runAllocation(cohort, DEFAULT_RULES, algorithm);
  const duration = medianDuration(() => runAllocation(cohort, DEFAULT_RULES, algorithm).durationMs);
  return {
    scénario: scenario,
    algorithme: algorithm,
    '1er vœu': `${(metrics.firstWishRate * 100).toFixed(1)} %`,
    'non affectés': `${(metrics.unassignedRate * 100).toFixed(1)} %`,
    'rang moyen': metrics.averageRank ?? '-',
    'paires bloquantes': metrics.blockingPairs,
    'temps médian (ms)': Math.round(duration * 100) / 100,
  };
}

/** Tableau Markdown */
function toMarkdown(rows: Row[]): string {
  const headers = Object.keys(rows[0] ?? {});
  const line = (cells: unknown[]) => `| ${cells.join(' | ')} |`;
  return [
    line(headers),
    line(headers.map(() => '---')),
    ...rows.map((r) => line(Object.values(r))),
  ].join('\n');
}

/** Comparatif chiffré des algorithmes sur 1000 étudiants */
function main(): void {
  const rows = SCENARIOS.flatMap((scenario) => ALGORITHMS.map((a) => benchmarkRow(a, scenario)));
  if (process.argv.includes('--md')) {
    console.log(toMarkdown(rows));
  } else {
    console.table(rows);
  }
  console.log(`\nNode ${process.version}, ${process.platform}/${process.arch}`);
}

main();
