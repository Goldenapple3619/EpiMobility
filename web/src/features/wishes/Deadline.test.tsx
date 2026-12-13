import { act, renderHook, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { paths } from '@/app/paths'
import { createMockApi } from '@/services/api/mockApi'
import { renderRoute } from '@/test/renderRoute'
import { useDeadlinePassed } from './useDeadlinePassed'

afterEach(() => {
  vi.useRealTimers()
})

describe('Correctif — date limite recalculée (hook)', () => {
  it('bascule exactement à l’échéance, sans rechargement', () => {
    vi.useFakeTimers({ now: Date.parse('2027-01-31T22:58:59Z') })
    const { result } = renderHook(() => useDeadlinePassed('2027-01-31T22:59:00Z'))
    expect(result.current).toBe(false)
    act(() => vi.advanceTimersByTime(999))
    expect(result.current).toBe(false)
    act(() => vi.advanceTimersByTime(1))
    expect(result.current).toBe(true)
  })

  it('réarme le minuteur au-delà de la limite de setTimeout (≈ 24,8 jours)', () => {
    vi.useFakeTimers({ now: Date.parse('2027-01-01T00:00:00Z') })
    const { result } = renderHook(() => useDeadlinePassed('2027-03-01T00:00:00Z'))
    act(() => vi.advanceTimersByTime(30 * 24 * 3600 * 1000))
    expect(result.current).toBe(false)
    act(() => vi.advanceTimersByTime(29 * 24 * 3600 * 1000))
    expect(result.current).toBe(true)
  })

  it('suit une nouvelle échéance et ignore une date absente ou illisible', () => {
    vi.useFakeTimers({ now: Date.parse('2027-01-01T00:00:00Z') })
    const { result, rerender } = renderHook(({ deadline }) => useDeadlinePassed(deadline), {
      initialProps: { deadline: '2026-12-31T00:00:00Z' as string | null },
    })
    expect(result.current).toBe(true)
    rerender({ deadline: '2027-01-01T00:00:05Z' })
    expect(result.current).toBe(false)
    act(() => vi.advanceTimersByTime(5000))
    expect(result.current).toBe(true)
    rerender({ deadline: null })
    expect(result.current).toBe(false)
    rerender({ deadline: 'pas une date' })
    expect(result.current).toBe(false)
  })
})

describe('Correctif — expiration de la campagne pendant l’utilisation', () => {
  const soon = () => new Date(Date.now() + 600).toISOString()

  it('passe la page « Mes vœux » en lecture seule, annonce et garde le focus', async () => {
    const api = createMockApi({ latencyMs: 0, storage: null, wishesDeadline: soon() })
    const { user } = renderRoute(paths.student.wishes, { role: 'student', api })
    await screen.findByText('2 vœux sur 5')
    // Modification locale non enregistrée, focus sur une commande qui va disparaître.
    await user.click(
      screen.getByRole('button', { name: 'Descendre Université fictive de Valmont' }),
    )
    screen.getByRole('button', { name: 'Monter Université fictive de Valmont' }).focus()

    const notice = await screen.findByText('Date limite dépassée', {}, { timeout: 3000 })
    expect(notice.closest('[role="status"]')).not.toBeNull()
    expect(
      screen.getByText(/modifications non enregistrées n’ont pas été transmises/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Monter|Descendre|Retirer|Valider/ })).toBeNull()
    expect(screen.queryByRole('combobox', { name: /Destination à ajouter/ })).toBeNull()
    await waitFor(() => expect(document.activeElement).not.toBe(document.body))
    expect(document.activeElement?.className).toContain('wishes__deadline')
  })

  it('ferme la fenêtre de validation si l’échéance survient pendant la confirmation', async () => {
    const base = createMockApi({ latencyMs: 0, storage: window.sessionStorage })
    await base.wishes.replaceMine(
      ['01', '02', '03', '04', '05'].map((n, i) => ({
        universityId: `uni-fictive-${n}`,
        rank: i + 1,
      })),
    )
    const api = createMockApi({
      latencyMs: 0,
      storage: window.sessionStorage,
      wishesDeadline: soon(),
    })
    const { user } = renderRoute(paths.student.wishes, { role: 'student', api })
    await user.click(await screen.findByRole('button', { name: 'Valider mes 5 vœux' }))
    expect(screen.getByRole('dialog', { name: 'Valider vos 5 vœux ?' })).toBeInTheDocument()
    await screen.findByText('Date limite dépassée', {}, { timeout: 3000 })
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Valider vos 5 vœux ?' })).toBeNull(),
    )
  })

  it('retire le bouton « Ajouter à mes vœux » de la fiche à l’échéance', async () => {
    const api = createMockApi({ latencyMs: 0, storage: null, wishesDeadline: soon() })
    renderRoute(paths.student.university('uni-fictive-02'), { role: 'student', api })
    expect(await screen.findByRole('button', { name: 'Ajouter à mes vœux' })).toBeInTheDocument()
    expect(
      await screen.findByText(/date limite de la campagne est dépassée/, {}, { timeout: 3000 }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ajouter à mes vœux' })).toBeNull()
  })
})
