import { Writable } from 'node:stream';
import pino from 'pino';
import { describe, expect, it } from 'vitest';
import { buildDatabaseUrl } from '../../src/config/env';
import { REDACTED_PATHS } from '../../src/lib/logger';
import { metricDeltas } from '../../src/modules/simulations/service';
import { countByBand, ENGLISH_BANDS } from '../../src/modules/stats/service';

const base = { DB_HOST: 'db', DB_PORT: 5432 } as Parameters<typeof buildDatabaseUrl>[0];

describe('URL de la base', () => {
  it('privilégie DATABASE_URL', () => {
    expect(buildDatabaseUrl({ ...base, DATABASE_URL: 'postgresql://x' })).toBe('postgresql://x');
  });

  it('se construit à partir des variables du docker-compose, mot de passe encodé', () => {
    const url = buildDatabaseUrl({
      ...base,
      POSTGRES_USER: 'mobility',
      POSTGRES_PASSWORD: 'p@ss/word',
      POSTGRES_DB: 'mobility',
      DB_SSLMODE: 'require',
    });
    expect(url).toBe('postgresql://mobility:p%40ss%2Fword@db:5432/mobility?sslmode=require');
  });

  it('est absente si rien n’est configuré', () => {
    expect(buildDatabaseUrl(base)).toBeNull();
  });
});

describe('logs', () => {
  it('masquent les tokens de session et les mots de passe', () => {
    let output = '';
    const stream = new Writable({
      write(chunk, _encoding, done) {
        output += String(chunk);
        done();
      },
    });
    const logger = pino({ redact: { paths: REDACTED_PATHS, censor: '[masqué]' } }, stream);
    logger.info({
      req: { headers: { authorization: 'Bearer secret-token', cookie: 'sid=secret-cookie' } },
      password: 'secret-password',
    });
    expect(output).not.toMatch(/secret/);
    expect(output).toMatch(/\[masqué\]/);
  });
});

describe('statistiques', () => {
  it('répartit les scores d’anglais par niveau CECRL', () => {
    const bands = countByBand([400, 600, 800, 950, 990], ENGLISH_BANDS);
    expect(bands.map((band) => band.count)).toEqual([1, 1, 1, 2]);
  });

  it('calcule les écarts du mode « et si »', () => {
    const deltas = metricDeltas(
      { firstWishRate: 0.5, unassignedRate: 0.2, averageRank: 1.5, blockingPairs: 0 },
      { firstWishRate: 0.6, unassignedRate: 0.2, averageRank: 1.4, blockingPairs: 12 },
    );
    expect(deltas).toEqual({
      firstWishRate: 0.1,
      unassignedRate: 0,
      averageRank: -0.1,
      blockingPairs: 12,
    });
  });
});
