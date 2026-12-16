import { useAsyncResource } from '@/hooks/useAsyncResource'
import { useApi } from '@/services/api/useApi'
import { CATALOGUE_PAGE_SIZE, toApiFilters, type CatalogueCriteria } from './catalogueParams'

export { CATALOGUE_PAGE_SIZE } from './catalogueParams'

/** Page de résultats du catalogue pour des critères combinés (filtrage côté API). */
export function useUniversityCatalogue(criteria: CatalogueCriteria, page: number) {
  const api = useApi()
  const filters = toApiFilters(criteria)
  return useAsyncResource(
    (signal) =>
      api.universities.list({ ...filters, page, pageSize: CATALOGUE_PAGE_SIZE }, { signal }),
    [
      api.mode,
      filters.search,
      filters.continent,
      filters.countryCode,
      filters.language,
      filters.englishLevelMax,
      filters.costOfLiving,
      page,
    ],
  )
}

/** Valeurs proposées dans les filtres ; une erreur n'empêche pas d'utiliser le catalogue. */
export function useCatalogueFilterOptions() {
  const api = useApi()
  return useAsyncResource((signal) => api.universities.filterOptions({ signal }), [api.mode])
}
