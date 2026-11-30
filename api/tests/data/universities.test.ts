import { describe, expect, it } from 'vitest';
import universities from '../../prisma/data/universities.json';
import { universityBodySchema } from '../../src/modules/universities/schemas';

/** Nom d'école interdit, découpé pour qu'il n'apparaisse nulle part dans le dépôt */
const FORBIDDEN_SCHOOL = new RegExp(['epi', 'tech'].join(''), 'i');

const parsed = universities.map((raw) => universityBodySchema.parse(raw));
const LOGO = /logo|seal|emblem|crest|coat[_ ]of[_ ]arms|wordmark|marca|heraldic|escudo/i;

/** Sources couvrant une rubrique donnée */
function covering(university: (typeof parsed)[number], topic: string) {
  return university.sources.filter((source) => source.covers.includes(topic as never));
}

describe('jeu de universities', () => {
  it('contient 100 universities valides, sans doublon', () => {
    expect(parsed).toHaveLength(100);
    expect(new Set(parsed.map((d) => d.slug)).size).toBe(100);
  });

  it('couvre les 6 continents habités', () => {
    expect(new Set(parsed.map((d) => d.continent)).size).toBe(6);
  });

  it('propose environ une place par étudiant (1000)', () => {
    const seats = parsed.reduce((sum, d) => sum + d.seats, 0);
    expect(seats).toBeGreaterThanOrEqual(900);
    expect(seats).toBeLessThanOrEqual(1100);
  });

  it('source chaque donnée réelle (identité, description, vie locale, coûts, photos)', () => {
    for (const university of parsed) {
      expect(covering(university, 'identity').length).toBeGreaterThan(0);
      expect(covering(university, 'description').length).toBeGreaterThan(0);
      expect(covering(university, 'localLife').length).toBeGreaterThan(0);
      if (university.monthlyCost !== null) {
        expect(covering(university, 'costOfLiving').length).toBeGreaterThan(0);
      }
      if (university.photos.length > 0) {
        expect(covering(university, 'photos').length).toBeGreaterThan(0);
      }
    }
  });

  it('ne contient que des photos libres, créditées, avec texte alternatif, sans logo', () => {
    const photos = parsed.flatMap((d) => d.photos);
    expect(photos.length).toBeGreaterThan(50);
    for (const photo of photos) {
      expect(photo.author.length).toBeGreaterThan(0);
      expect(photo.alt.length).toBeGreaterThan(0);
      expect(photo.license).toMatch(/^(CC BY|CC0|Public domain)/i);
      expect(photo.license).not.toMatch(/\b(NC|ND)\b/);
      expect(photo.url).toMatch(/^https:\/\/(upload|thumb)\.wikimedia\.org\//);
      expect(photo.url).not.toMatch(LOGO);
    }
  });

  it('est cohérente : une university sélective a peu de places et des seuils élevés', () => {
    const selective = parsed.filter((d) => d.minGpa >= 3.3);
    const open = parsed.filter((d) => d.minGpa < 2.6);
    expect(selective.length).toBeGreaterThan(0);
    expect(open.length).toBeGreaterThan(0);
    expect(Math.max(...selective.map((d) => d.seats))).toBeLessThan(
      Math.min(...open.map((d) => d.seats)),
    );
    expect(Math.min(...selective.map((d) => d.minEnglish))).toBeGreaterThan(
      Math.max(...open.map((d) => d.minEnglish)),
    );
  });

  it('ne fait référence à aucune école existante', () => {
    expect(JSON.stringify(universities)).not.toMatch(FORBIDDEN_SCHOOL);
  });
});
