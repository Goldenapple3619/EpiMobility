import type { Criterion } from '@prisma/client';
import type { RulesConfig } from '../../engine';
import { badRequest, notFound } from '../../lib/httpError';
import { toJsonValue } from '../../lib/json';
import { prisma } from '../../lib/prisma';
import type { RulesetBody, RulesInput } from './schemas';

export function listRulesets() {
  return prisma.ruleset.findMany({ orderBy: { version: 'desc' } });
}

export async function getRuleset(id: string) {
  const ruleset = await prisma.ruleset.findUnique({ where: { id } });
  if (!ruleset) {
    throw notFound('RULESET_NOT_FOUND', 'Jeu de règles introuvable');
  }
  return ruleset;
}

/** Toutes les clés de critères utilisées par les règles */
function collectKeys(rules: RulesInput): string[] {
  const keys = [
    ...rules.criteria.map((rule) => rule.key),
    ...rules.bonuses.map((bonus) => bonus.key),
    ...rules.tieBreak,
  ];
  return [...new Set(keys)];
}

/** Charge les critères utilisés et refuse les clés inconnues */
async function loadCriteria(keys: string[]): Promise<Map<string, Criterion>> {
  const criteria = await prisma.criterion.findMany({ where: { key: { in: keys } } });
  const byKey = new Map(criteria.map((criterion) => [criterion.key, criterion]));
  const unknown = keys.filter((key) => !byKey.has(key));
  if (unknown.length > 0) {
    throw badRequest('UNKNOWN_CRITERION', 'Critères inconnus', { keys: unknown });
  }
  return byKey;
}

/**
 * Règles complètes pour le moteur. Les bornes de chaque critère sont copiées dans la
 * configuration : modifier un critère plus tard ne change pas une configuration existante.
 */
export async function resolveRules(rules: RulesInput): Promise<RulesConfig> {
  const criteria = await loadCriteria(collectKeys(rules));
  return {
    criteria: rules.criteria.map((rule) => {
      const { min, max } = criteria.get(rule.key) as Criterion;
      return { ...rule, min, max };
    }),
    bonuses: rules.bonuses,
    tieBreak: rules.tieBreak,
  };
}

/** Prochain numéro de version */
async function nextVersion(): Promise<number> {
  const last = await prisma.ruleset.findFirst({ orderBy: { version: 'desc' } });
  return (last?.version ?? 0) + 1;
}

/** Crée une nouvelle version. Une configuration n'est jamais modifiée. */
export async function createRuleset(body: RulesetBody) {
  const rules = await resolveRules(body.rules);
  return prisma.ruleset.create({
    data: { name: body.name, version: await nextVersion(), rules: toJsonValue(rules) },
  });
}
