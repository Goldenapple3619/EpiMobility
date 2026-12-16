import type { Id } from '@/types/domain'
import { MAX_WISHES } from './rules'

/**
 * Opérations pures sur le brouillon de vœux (liste ordonnée d'identifiants, rang = index + 1).
 * Chacune renvoie soit la nouvelle liste, soit un motif de refus affichable.
 */
export type DraftResult =
  Readonly<{ ok: true; draft: readonly Id[] }> | Readonly<{ ok: false; error: string }>

export const draftErrors = {
  full: `Vous avez déjà ${MAX_WISHES} vœux : retirez ou remplacez une destination.`,
  duplicate: 'Cette destination figure déjà dans vos vœux.',
  empty: 'Choisissez une destination.',
} as const

export function addWish(draft: readonly Id[], id: Id | null): DraftResult {
  if (!id) return { ok: false, error: draftErrors.empty }
  if (draft.includes(id)) return { ok: false, error: draftErrors.duplicate }
  if (draft.length >= MAX_WISHES) return { ok: false, error: draftErrors.full }
  return { ok: true, draft: [...draft, id] }
}

export function removeWish(draft: readonly Id[], index: number): DraftResult {
  if (index < 0 || index >= draft.length) return { ok: true, draft }
  return { ok: true, draft: draft.filter((_, position) => position !== index) }
}

export function replaceWish(draft: readonly Id[], index: number, id: Id | null): DraftResult {
  if (!id) return { ok: false, error: draftErrors.empty }
  if (draft.some((current, position) => current === id && position !== index)) {
    return { ok: false, error: draftErrors.duplicate }
  }
  return { ok: true, draft: draft.map((current, position) => (position === index ? id : current)) }
}

export function moveWish(draft: readonly Id[], index: number, direction: -1 | 1): DraftResult {
  const target = index + direction
  if (index < 0 || index >= draft.length || target < 0 || target >= draft.length) {
    return { ok: true, draft }
  }
  const next = [...draft]
  ;[next[index], next[target]] = [next[target], next[index]]
  return { ok: true, draft: next }
}

export function sameOrder(a: readonly Id[], b: readonly Id[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index])
}

/** Validation finale : exactement `MAX_WISHES` vœux, sans doublon. */
export function canSubmit(draft: readonly Id[]): boolean {
  return draft.length === MAX_WISHES && new Set(draft).size === draft.length
}
