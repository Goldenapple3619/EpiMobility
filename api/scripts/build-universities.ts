/**
 * Construit prisma/data/universities.json à partir de prisma/data/universities.source.json.
 *
 * Données réelles, récupérées automatiquement et sourcées :
 *  - coordonnées GPS : Wikipédia (API MediaWiki, extension GeoData)
 *  - photos : image principale des pages Wikipédia, hébergée sur Wikimedia Commons ;
 *    auteur et licence lus dans les métadonnées Commons ; seules les licences libres
 *    (CC BY, CC BY-SA, CC0, domaine public) sont gardées ; logos, sceaux, blasons exclus
 *  - coût de la vie : niveau des prix du pays (Banque mondiale), appliqué à un panier de référence
 *
 * Données fictives cohérentes (places, seuils, durée, période, frais) : calculées à partir
 * du niveau de sélectivité (tier) avec un aléatoire reproductible.
 *
 * Usage : npm run data:build  (réseau requis, résultat à relire puis commiter)
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRng, roundToStep } from '../src/generator/random';

const DATA_DIR = join(__dirname, '..', 'prisma', 'data');
const USER_AGENT = 'mobilite-api-data-builder/1.0 (student project)'; // ASCII : sinon refus 403
const WIKI_API = 'https://en.wikipedia.org/w/api.php';
const COMMONS_API = 'https://commons.wikimedia.org/w/api.php';
const WORLD_BANK = 'https://api.worldbank.org/v2';
const PPP_INDICATOR = 'PA.NUS.PRVT.PP';
const FX_INDICATOR = 'PA.NUS.FCRF';

interface UniversitySource {
  slug: string;
  name: string;
  wiki: string;
  city: string;
  cityWiki: string;
  country: string;
  iso3: string;
  continent: string;
  language: string;
  website: string;
  fields: string[];
  tier: 1 | 2 | 3;
  description: string;
  localLife: string;
}

interface WikiPage {
  title: string;
  fullurl?: string;
  coordinates?: Array<{ lat: number; lon: number }>;
  pageimage?: string;
}

interface Photo {
  kind: 'CAMPUS' | 'CITY';
  url: string;
  author: string;
  license: string;
  licenseUrl: string | null;
  sourceUrl: string;
  alt: string;
}

/**
 * Panier mensuel de référence pour un étudiant en France, en euros.
 * HYPOTHÈSE DU GROUPE (ordre de grandeur), multipliée par le niveau des prix de chaque pays.
 * Voir docs/data.md : à remplacer par un budget de référence sourcé si disponible.
 */
export const REFERENCE_BASKET = { housing: 550, food: 300, transport: 40, other: 150 };

/** Paramètres fictifs par niveau de sélectivité : sélective = peu de places, seuils élevés */
export const TIERS = {
  1: { seats: [3, 6], gpa: [3.3, 3.6], english: [800, 880] },
  2: { seats: [8, 13], gpa: [2.7, 3.0], english: [650, 750] },
  3: { seats: [12, 18], gpa: [2.0, 2.5], english: [450, 600] },
} as const;

/** Noms de fichiers exclus d'office (logos, sceaux, cartes...) */
const EXCLUDED_IMAGE =
  /logo|seal|emblem|crest|coat[_ ]of[_ ]arms|wappen|flag|signature|map|locator|marca|wordmark|brand|insignia|heraldic|escudo|\.svg$/i;
/** Catégories ou descriptions Commons qui signalent un logo ou un emblème */
const EXCLUDED_METADATA = /logo|coat of arms|seal|emblem|heraldr|wordmark|insignia|escudo/i;
const FREE_LICENSE = /^(cc[ -]by(-sa)?( [\d.]+)?|cc0|public domain|pd)/i;
const NON_FREE = /\b(nc|nd)\b/i;

const MAX_ATTEMPTS = 6;

/** Pause, en millisecondes */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Requête JSON avec User-Agent explicite ; relance avec attente si le service limite le débit */
async function getJson<T>(url: string): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    if (response.ok) {
      return (await response.json()) as T;
    }
    const retryable = response.status === 429 || response.status === 403 || response.status >= 500;
    if (!retryable || attempt >= MAX_ATTEMPTS) {
      throw new Error(`${response.status} sur ${url}`);
    }
    const retryAfter = Number(response.headers.get('retry-after')) || 0;
    const wait = Math.max(retryAfter * 1000, 2000 * 2 ** attempt);
    console.warn(`… ${response.status}, nouvelle tentative dans ${wait / 1000} s`);
    await sleep(wait);
  }
}

/** Découpe en paquets (l'API MediaWiki accepte 50 titres par requête) */
function chunk<T>(items: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size),
  );
}

/** Pages Wikipédia par titre demandé (redirections suivies) */
async function fetchWikiPages(titles: string[]): Promise<Map<string, WikiPage>> {
  const result = new Map<string, WikiPage>();
  for (const batch of chunk([...new Set(titles)], 50)) {
    await sleep(1500);
    const params = new URLSearchParams({
      action: 'query',
      format: 'json',
      formatversion: '2',
      redirects: '1',
      prop: 'coordinates|pageimages|info',
      inprop: 'url',
      piprop: 'name',
      colimit: 'max',
      titles: batch.join('|'),
    });
    const data = await getJson<{
      query: {
        pages: WikiPage[];
        normalized?: Array<{ from: string; to: string }>;
        redirects?: Array<{ from: string; to: string }>;
      };
    }>(`${WIKI_API}?${params}`);
    const byTitle = new Map(data.query.pages.map((page) => [page.title, page]));
    for (const title of batch) {
      let resolved = title;
      for (const step of [...(data.query.normalized ?? []), ...(data.query.redirects ?? [])]) {
        if (step.from === resolved) {
          resolved = step.to;
        }
      }
      const page = byTitle.get(resolved);
      if (page?.fullurl) {
        result.set(title, page);
      }
    }
  }
  return result;
}

/** Retire les balises HTML des métadonnées Commons */
function stripHtml(value: string): string {
  return value
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

interface ImageInfo {
  url: string;
  author: string;
  license: string;
  licenseUrl: string | null;
  sourceUrl: string;
  objectName: string;
}

interface CommonsPage {
  title: string;
  imageinfo?: Array<{
    thumburl?: string;
    url: string;
    descriptionurl: string;
    extmetadata?: Record<string, { value: string } | undefined>;
  }>;
}

/** Infos d'une image Commons, ou null si elle n'est pas libre, pas créditée, ou est un logo */
export function parseImageInfo(page: CommonsPage): ImageInfo | null {
  const info = page.imageinfo?.[0];
  const meta = info?.extmetadata ?? {};
  const license = stripHtml(meta.LicenseShortName?.value ?? '');
  const author = stripHtml(meta.Artist?.value ?? '');
  const described = `${meta.Categories?.value ?? ''} ${meta.ImageDescription?.value ?? ''}`;
  const isLogo = EXCLUDED_METADATA.test(described);
  if (!info || !author || isLogo || !FREE_LICENSE.test(license) || NON_FREE.test(license)) {
    return null;
  }
  return {
    url: (info.thumburl ?? info.url).split('?')[0] as string,
    author: author.slice(0, 200),
    license,
    licenseUrl: meta.LicenseUrl?.value ?? null,
    sourceUrl: info.descriptionurl,
    objectName: stripHtml(meta.ObjectName?.value ?? '').slice(0, 120),
  };
}

/** Métadonnées Commons (auteur, licence) des fichiers, uniquement s'ils sont sous licence libre */
async function fetchImageInfos(files: string[]): Promise<Map<string, ImageInfo>> {
  const result = new Map<string, ImageInfo>();
  const candidates = [...new Set(files)].filter((file) => !EXCLUDED_IMAGE.test(file));
  for (const batch of chunk(candidates, 50)) {
    await sleep(1500);
    const params = new URLSearchParams({
      action: 'query',
      format: 'json',
      formatversion: '2',
      prop: 'imageinfo',
      iiprop: 'url|extmetadata',
      iiurlwidth: '1280',
      titles: batch.map((file) => `File:${file}`).join('|'),
    });
    const data = await getJson<{ query: { pages: CommonsPage[] } }>(`${COMMONS_API}?${params}`);
    for (const page of data.query.pages) {
      const info = parseImageInfo(page);
      if (info) {
        result.set(page.title.replace(/^File:/, '').replace(/ /g, '_'), info);
      }
    }
  }
  return result;
}

const FIRST_YEAR = 2015;

/** Valeurs annuelles d'un indicateur Banque mondiale : pays ISO3 -> année -> valeur */
async function fetchIndicator(
  indicator: string,
  iso3: string[],
): Promise<Map<string, Map<string, number>>> {
  const url = `${WORLD_BANK}/country/all/indicator/${indicator}?format=json&date=${FIRST_YEAR}:${new Date().getFullYear()}&per_page=20000`;
  const [, rows] =
    await getJson<
      [unknown, Array<{ countryiso3code: string; date: string; value: number | null }>]
    >(url);
  const wanted = new Set(iso3);
  const result = new Map<string, Map<string, number>>();
  for (const row of rows ?? []) {
    if (row.value && wanted.has(row.countryiso3code)) {
      const years = result.get(row.countryiso3code) ?? new Map<string, number>();
      years.set(row.date, row.value);
      result.set(row.countryiso3code, years);
    }
  }
  return result;
}

/** PPA / taux de change de la même année (la plus récente disponible pour les deux) */
function sameYearRatio(ppp?: Map<string, number>, fx?: Map<string, number>): number | undefined {
  const years = [...(ppp?.keys() ?? [])]
    .filter((year) => fx?.has(year))
    .sort()
    .reverse();
  const year = years[0];
  return year ? (ppp?.get(year) as number) / (fx?.get(year) as number) : undefined;
}

/** Niveau des prix de chaque pays relativement à la France (1 = France) */
async function fetchPriceLevels(iso3: string[]): Promise<Map<string, number>> {
  const codes = [...new Set([...iso3, 'FRA'])];
  // Requêtes l'une après l'autre : l'API de la Banque mondiale refuse les rafales
  const ppp = await fetchIndicator(PPP_INDICATOR, codes);
  const fx = await fetchIndicator(FX_INDICATOR, codes);
  const level = (code: string) => sameYearRatio(ppp.get(code), fx.get(code));
  const france = level('FRA');
  if (!france) {
    throw new Error('Niveau des prix de la France introuvable');
  }
  const result = new Map<string, number>();
  for (const code of codes) {
    const value = level(code);
    if (value) {
      result.set(code, value / france);
    }
  }
  return result;
}

/** Coûts mensuels estimés (euros, arrondis à 10) */
export function estimateCosts(priceLevel: number | undefined) {
  if (priceLevel === undefined) {
    return { housingCost: null, foodCost: null, transportCost: null, monthlyCost: null };
  }
  const scale = (value: number) => Math.max(10, Math.round((value * priceLevel) / 10) * 10);
  const housingCost = scale(REFERENCE_BASKET.housing);
  const foodCost = scale(REFERENCE_BASKET.food);
  const transportCost = scale(REFERENCE_BASKET.transport);
  const other = scale(REFERENCE_BASKET.other);
  return {
    housingCost,
    foodCost,
    transportCost,
    monthlyCost: housingCost + foodCost + transportCost + other,
  };
}

/** Graine stable dérivée du slug */
function seedFromSlug(slug: string): number {
  return [...slug].reduce((hash, char) => (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0, 7);
}

/** Valeur reproductible dans un intervalle */
function pick(rng: () => number, [min, max]: readonly [number, number], step: number): number {
  return roundToStep(min + rng() * (max - min), step);
}

/** Conditions d'accès et infos pratiques fictives, cohérentes avec la sélectivité */
export function fictionalTerms(source: UniversitySource, latitude: number) {
  const rng = createRng(seedFromSlug(source.slug));
  const tier = TIERS[source.tier];
  const southern = latitude < 0;
  return {
    seats: pick(rng, tier.seats, 1),
    minGpa: pick(rng, tier.gpa, 0.05),
    minEnglish: pick(rng, tier.english, 5),
    duration: '1 semestre',
    period: southern ? 'Février – juin' : 'Septembre – janvier',
    fees: "Frais de scolarité couverts par l'accord d'échange (fictif) ; frais administratifs locaux possibles",
  };
}

/** Photo d'une page Wikipédia, si elle est libre et n'est pas un logo */
function toPhoto(
  page: WikiPage | undefined,
  infos: Map<string, ImageInfo>,
  kind: Photo['kind'],
  label: string,
): Photo | null {
  const info = page?.pageimage ? infos.get(page.pageimage) : undefined;
  if (!info) {
    return null;
  }
  const subject = kind === 'CAMPUS' ? `Bâtiment ou campus de ${label}` : `Vue de ${label}`;
  return {
    kind,
    url: info.url,
    author: info.author,
    license: info.license,
    licenseUrl: info.licenseUrl,
    sourceUrl: info.sourceUrl,
    alt: info.objectName ? `${subject} (${info.objectName})` : subject,
  };
}

interface Context {
  pages: Map<string, WikiPage>;
  infos: Map<string, ImageInfo>;
  priceLevels: Map<string, number>;
  consulted: string;
  warnings: string[];
}

/** Sources de chaque rubrique de la fiche */
function buildSources(
  source: UniversitySource,
  uniPage: WikiPage | undefined,
  cityPage: WikiPage | undefined,
  hasCosts: boolean,
  hasPhotos: boolean,
  consulted: string,
) {
  return [
    { label: 'Site officiel', url: source.website, covers: ['identity', 'description'] },
    uniPage && {
      label: `Wikipédia : ${uniPage.title} (consulté le ${consulted})`,
      url: uniPage.fullurl,
      covers: ['identity', 'description'],
    },
    cityPage && {
      label: `Wikipédia : ${cityPage.title} (consulté le ${consulted})`,
      url: cityPage.fullurl,
      covers: ['localLife'],
    },
    hasCosts && {
      label: `Banque mondiale, ${PPP_INDICATOR} et ${FX_INDICATOR} (niveau des prix, consulté le ${consulted})`,
      url: `https://data.worldbank.org/indicator/${PPP_INDICATOR}?locations=${source.iso3}`,
      covers: ['costOfLiving'],
    },
    hasPhotos && {
      label: 'Wikimedia Commons (auteur et licence de chaque photo)',
      url: 'https://commons.wikimedia.org/',
      covers: ['photos'],
    },
  ].filter(Boolean);
}

/** Coordonnées GPS : celles de l'université, sinon celles de la ville */
function resolveCoordinates(source: UniversitySource, ctx: Context) {
  const uniCoords = ctx.pages.get(source.wiki)?.coordinates?.[0];
  const coords = uniCoords ?? ctx.pages.get(source.cityWiki)?.coordinates?.[0];
  if (!coords) {
    throw new Error(`${source.slug} : aucune coordonnée GPS trouvée`);
  }
  if (!uniCoords) {
    ctx.warnings.push(`${source.slug} : GPS de la ville utilisé`);
  }
  return {
    latitude: Math.round(coords.lat * 1e5) / 1e5,
    longitude: Math.round(coords.lon * 1e5) / 1e5,
  };
}

/** Fiche complète d'une université */
function buildUniversity(source: UniversitySource, ctx: Context) {
  const uniPage = ctx.pages.get(source.wiki);
  const cityPage = ctx.pages.get(source.cityWiki);
  const coords = resolveCoordinates(source, ctx);
  const priceLevel = ctx.priceLevels.get(source.iso3);
  const photos = [
    toPhoto(uniPage, ctx.infos, 'CAMPUS', source.name),
    toPhoto(cityPage, ctx.infos, 'CITY', source.city),
  ].filter((photo): photo is Photo => photo !== null);
  if (!uniPage) ctx.warnings.push(`${source.slug} : page « ${source.wiki} » introuvable`);
  if (priceLevel === undefined) ctx.warnings.push(`${source.slug} : pas de niveau des prix`);
  if (photos.length === 0) ctx.warnings.push(`${source.slug} : aucune photo libre trouvée`);
  const { slug, name, city, country, continent, description, fields, localLife } = source;
  return {
    ...{ slug, name, city, country, continent, ...coords, description, fields },
    teachingLanguage: source.language,
    localLife,
    ...estimateCosts(priceLevel),
    ...fictionalTerms(source, coords.latitude),
    sources: buildSources(
      source,
      uniPage,
      cityPage,
      priceLevel !== undefined,
      photos.length > 0,
      ctx.consulted,
    ),
    photos,
  };
}

async function main(): Promise<void> {
  const sources = JSON.parse(
    readFileSync(join(DATA_DIR, 'universities.source.json'), 'utf8'),
  ) as UniversitySource[];
  const pages = await fetchWikiPages(sources.flatMap((s) => [s.wiki, s.cityWiki]));
  const images = [...pages.values()].map((page) => page.pageimage).filter(Boolean) as string[];
  const ctx: Context = {
    pages,
    infos: await fetchImageInfos(images),
    priceLevels: await fetchPriceLevels(sources.map((s) => s.iso3)),
    consulted: new Date().toISOString().slice(0, 10),
    warnings: [],
  };
  const universities = sources.map((source) => buildUniversity(source, ctx));
  writeFileSync(join(DATA_DIR, 'universities.json'), `${JSON.stringify(universities, null, 2)}\n`);
  const seats = universities.reduce((sum, d) => sum + d.seats, 0);
  console.log(`${universities.length} universités écrites, ${seats} places au total`);
  ctx.warnings.forEach((warning) => console.warn(`⚠ ${warning}`));
}

// Lancé directement (npm run data:build), pas quand un test importe ses fonctions
if (process.argv[1]?.endsWith('build-universities.ts')) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
}
