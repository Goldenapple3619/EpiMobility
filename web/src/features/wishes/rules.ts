import type { Id, Wish } from '@/types/domain'
import type { WishInput } from '@/services/api/types'

/** Nombre de vœux : maximum pendant le brouillon, nombre exact exigé pour la validation finale. */
export const MAX_WISHES = 5

/** Liste ordonnée → corps de `PUT /me/wishes` (rangs 1..n consécutifs). */
export function toWishInputs(universityIds: readonly Id[]): WishInput[] {
  return universityIds.map((universityId, index) => ({ universityId, rank: index + 1 }))
}

export function orderedUniversityIds(wishes: readonly Wish[]): Id[] {
  return [...wishes].sort((a, b) => a.rank - b.rank).map((wish) => wish.universityId)
}
