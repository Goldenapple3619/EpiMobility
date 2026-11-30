import { describe, expect, it } from 'vitest';
import {
  estimateCosts,
  fictionalTerms,
  parseImageInfo,
  REFERENCE_BASKET,
} from '../../scripts/build-universities';

/** Page Commons minimale pour les tests */
function commonsPage(meta: Record<string, string>) {
  const extmetadata = Object.fromEntries(Object.entries(meta).map(([k, value]) => [k, { value }]));
  return {
    title: 'File:Campus.jpg',
    imageinfo: [
      {
        url: 'https://upload.wikimedia.org/x.jpg',
        descriptionurl: 'https://commons…',
        extmetadata,
      },
    ],
  };
}

describe('collecte des photos', () => {
  it('garde une photo libre et créditée', () => {
    const info = parseImageInfo(
      commonsPage({ LicenseShortName: 'CC BY-SA 4.0', Artist: '<a>Jane</a>' }),
    );
    expect(info?.author).toBe('Jane');
  });

  it('refuse une licence non commerciale, une photo sans auteur ou un logo', () => {
    expect(
      parseImageInfo(commonsPage({ LicenseShortName: 'CC BY-NC 2.0', Artist: 'A' })),
    ).toBeNull();
    expect(parseImageInfo(commonsPage({ LicenseShortName: 'CC BY 4.0' }))).toBeNull();
    const logo = commonsPage({
      LicenseShortName: 'CC0',
      Artist: 'A',
      Categories: 'Logos of universities',
    });
    expect(parseImageInfo(logo)).toBeNull();
  });
});

describe('coût de la vie', () => {
  it('applique le niveau des prix au panier de référence', () => {
    const france = estimateCosts(1);
    expect(france.housingCost).toBe(REFERENCE_BASKET.housing);
    expect(estimateCosts(0.5).monthlyCost).toBeLessThan(france.monthlyCost as number);
  });

  it('reste vide sans donnée source', () => {
    expect(estimateCosts(undefined).monthlyCost).toBeNull();
  });
});

describe('données fictives', () => {
  const base = { slug: 'exemple', tier: 1 } as Parameters<typeof fictionalTerms>[0];

  it('sont reproductibles', () => {
    expect(fictionalTerms(base, 45)).toEqual(fictionalTerms(base, 45));
  });

  it('suivent la sélectivité', () => {
    const selective = fictionalTerms(base, 45);
    const open = fictionalTerms({ ...base, tier: 3 }, 45);
    expect(selective.seats).toBeLessThan(open.seats);
    expect(selective.minGpa).toBeGreaterThan(open.minGpa);
  });

  it('adaptent la période à l’hémisphère', () => {
    expect(fictionalTerms(base, -33).period).not.toBe(fictionalTerms(base, 48).period);
  });
});
