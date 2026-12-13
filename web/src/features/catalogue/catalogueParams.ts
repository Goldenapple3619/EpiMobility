import type { UniversityFilters } from '@/services/api/types'
import { CEFR_LEVELS, type CefrLevel, type Continent, type CostOfLivingLevel } from '@/types/domain'
import { continentLabels, costOfLivingLabels } from './labels'

export const CATALOGUE_PAGE_SIZE = 12

/** Noms des paramètres d'URL (lisibles, en français) : l'URL du catalogue est partageable. */
export const catalogueParamNames = {
  search: 'q',
  continent: 'continent',
  countryCode: 'pays',
  language: 'langue',
  englishLevelMax: 'anglais',
  costOfLiving: 'cout',
  page: 'page',
  view: 'vue',
} as const

/** Mode d'affichage du catalogue (WEB-11) : grille paginée ou carte. */
export type CatalogueView = 'list' | 'map'

export function readView(params: URLSearchParams): CatalogueView {
  return params.get(catalogueParamNames.view) === 'carte' ? 'map' : 'list'
}

export type CatalogueCriteria = Readonly<{
  search: string
  continent: Continent | null
  countryCode: string | null
  language: string | null
  englishLevelMax: CefrLevel | null
  costOfLiving: CostOfLivingLevel | null
}>

export const EMPTY_CRITERIA: CatalogueCriteria = {
  search: '',
  continent: null,
  countryCode: null,
  language: null,
  englishLevelMax: null,
  costOfLiving: null,
}

function isContinent(value: string | null): value is Continent {
  return value !== null && value in continentLabels
}

function isCost(value: string | null): value is CostOfLivingLevel {
  return value !== null && value in costOfLivingLabels
}

function isCefr(value: string | null): value is CefrLevel {
  return value !== null && (CEFR_LEVELS as readonly string[]).includes(value)
}

/** Lecture tolérante : une valeur inconnue (URL modifiée à la main) est simplement ignorée. */
export function readCriteria(params: URLSearchParams): CatalogueCriteria {
  const continent = params.get(catalogueParamNames.continent)
  const cost = params.get(catalogueParamNames.costOfLiving)
  const english = params.get(catalogueParamNames.englishLevelMax)?.toUpperCase() ?? null
  const country = params.get(catalogueParamNames.countryCode)?.trim().toUpperCase() ?? ''
  const language = params.get(catalogueParamNames.language)?.trim().toLowerCase() ?? ''
  return {
    search: params.get(catalogueParamNames.search)?.trim() ?? '',
    continent: isContinent(continent) ? continent : null,
    countryCode: /^[A-Z]{2}$/.test(country) ? country : null,
    language: /^[a-z]{2,3}$/.test(language) ? language : null,
    englishLevelMax: isCefr(english) ? english : null,
    costOfLiving: isCost(cost) ? cost : null,
  }
}

export function readPage(params: URLSearchParams): number {
  const page = Number(params.get(catalogueParamNames.page))
  return Number.isInteger(page) && page > 0 ? page : 1
}

/** Paramètres d'URL ordonnés ; les critères vides et la page 1 sont omis. */
export function writeCriteria(
  criteria: CatalogueCriteria,
  page = 1,
  view: CatalogueView = 'list',
): URLSearchParams {
  const params = new URLSearchParams()
  if (criteria.search) params.set(catalogueParamNames.search, criteria.search)
  if (criteria.continent) params.set(catalogueParamNames.continent, criteria.continent)
  if (criteria.countryCode) params.set(catalogueParamNames.countryCode, criteria.countryCode)
  if (criteria.language) params.set(catalogueParamNames.language, criteria.language)
  if (criteria.englishLevelMax)
    params.set(catalogueParamNames.englishLevelMax, criteria.englishLevelMax)
  if (criteria.costOfLiving) params.set(catalogueParamNames.costOfLiving, criteria.costOfLiving)
  if (page > 1) params.set(catalogueParamNames.page, String(page))
  if (view === 'map') params.set(catalogueParamNames.view, 'carte')
  return params
}

export function toApiFilters(criteria: CatalogueCriteria): UniversityFilters {
  return {
    search: criteria.search || undefined,
    continent: criteria.continent ?? undefined,
    countryCode: criteria.countryCode ?? undefined,
    language: criteria.language ?? undefined,
    englishLevelMax: criteria.englishLevelMax ?? undefined,
    costOfLiving: criteria.costOfLiving ?? undefined,
  }
}

export function countActiveFilters(criteria: CatalogueCriteria): number {
  return [
    criteria.continent,
    criteria.countryCode,
    criteria.language,
    criteria.englishLevelMax,
    criteria.costOfLiving,
  ].filter(Boolean).length
}
