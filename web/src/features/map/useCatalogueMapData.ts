import { useAsyncResource } from '@/hooks/useAsyncResource'
import { useApi } from '@/services/api/useApi'
import type { University } from '@/types/domain'
import { toApiFilters, type CatalogueCriteria } from '../catalogue/catalogueParams'

/** Taille maximale d'une page selon le contrat provisoire. */
const MAP_PAGE_SIZE = 100
/** Garde-fou : au-delà, la carte signale un affichage partiel (endpoint dédié à prévoir). */
const MAX_PAGES = 10

export type CatalogueMapData = Readonly<{
  universities: readonly University[]
  totalItems: number
  /** Vrai si toutes les destinations filtrées n'ont pas pu être chargées. */
  truncated: boolean
}>

/**
 * Toutes les destinations correspondant aux filtres (et non la seule page affichée), pour que
 * la carte et sa liste alternative représentent exactement le même résultat.
 */
export function useCatalogueMapData(criteria: CatalogueCriteria, enabled: boolean) {
  const api = useApi()
  const filters = toApiFilters(criteria)
  return useAsyncResource<CatalogueMapData | null>(
    async (signal) => {
      if (!enabled) return null
      const universities: University[] = []
      let page = 1
      let totalPages: number
      let totalItems: number
      do {
        const result = await api.universities.list(
          { ...filters, page, pageSize: MAP_PAGE_SIZE },
          { signal },
        )
        universities.push(...result.items)
        totalPages = result.totalPages
        totalItems = result.totalItems
        page += 1
      } while (page <= totalPages && page <= MAX_PAGES)
      return { universities, totalItems, truncated: universities.length < totalItems }
    },
    [
      api.mode,
      enabled,
      filters.search,
      filters.continent,
      filters.countryCode,
      filters.language,
      filters.englishLevelMax,
      filters.costOfLiving,
    ],
  )
}
