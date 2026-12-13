import type { EpiMobilityApi } from '@/services/api/types'
import type { University } from '@/types/domain'

const PAGE_SIZE = 100
const MAX_PAGES = 10

/** Toutes les destinations publiées (pages de 100, contrat provisoire), pour le choix des vœux. */
export async function fetchAllUniversities(
  api: EpiMobilityApi,
  signal: AbortSignal,
): Promise<University[]> {
  const universities: University[] = []
  let page = 1
  let totalPages: number
  do {
    const result = await api.universities.list({ page, pageSize: PAGE_SIZE }, { signal })
    universities.push(...result.items)
    totalPages = result.totalPages
    page += 1
  } while (page <= totalPages && page <= MAX_PAGES)
  return universities
}
