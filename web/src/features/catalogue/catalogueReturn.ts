import { paths } from '@/app/paths'
import { readCriteria, readPage, readView, writeCriteria } from './catalogueParams'

/** État d'historique transmis du catalogue vers une fiche (conservé au rechargement). */
export type CatalogueReturnState = Readonly<{ catalogueSearch: string }>

export function catalogueReturnState(search: string): CatalogueReturnState {
  return { catalogueSearch: search }
}

/**
 * URL de retour au catalogue avec les filtres d'origine. L'état d'historique est une donnée
 * non fiable (modifiable) : il est relu puis réécrit via les filtres connus, jamais recopié tel quel.
 */
export function catalogueReturnUrl(state: unknown): string {
  if (typeof state !== 'object' || state === null || !('catalogueSearch' in state)) {
    return paths.student.catalogue
  }
  const { catalogueSearch } = state
  if (typeof catalogueSearch !== 'string') return paths.student.catalogue
  const params = new URLSearchParams(catalogueSearch)
  const query = writeCriteria(readCriteria(params), readPage(params), readView(params)).toString()
  return query ? `${paths.student.catalogue}?${query}` : paths.student.catalogue
}
