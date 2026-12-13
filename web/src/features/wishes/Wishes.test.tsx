import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { paths } from '@/app/paths'
import { createMockApi } from '@/services/api/mockApi'
import type { EpiMobilityApi } from '@/services/api/types'
import { ApiError } from '@/services/http/ApiError'
import { expectNoAxeViolations } from '@/test/axe'
import { renderRoute } from '@/test/renderRoute'
import { toWishInputs } from './rules'
import { addWish, canSubmit, draftErrors, moveWish, removeWish, replaceWish } from './wishDraft'

const ids = (...ranks: number[]) =>
  ranks.map((rank) => `uni-fictive-${String(rank).padStart(2, '0')}`)
const mock = (options: Parameters<typeof createMockApi>[0] = {}) =>
  createMockApi({ latencyMs: 0, storage: window.sessionStorage, ...options })

function list() {
  return screen.getByRole('list', { name: 'Vœux classés par ordre de préférence' })
}

function names() {
  return within(list())
    .getAllByRole('listitem')
    .map((item) => within(item).getByRole('link').textContent)
}

async function openWishes(api: EpiMobilityApi = mock()) {
  const view = renderRoute(paths.student.wishes, { role: 'student', api })
  await screen.findByText(/vœux? sur 5/)
  return view
}

describe('WEB-12 — règles du brouillon (limites 0, 1, 5, 6 et doublons)', () => {
  it('ajoute de 0 à 5 vœux puis refuse le 6ᵉ', () => {
    let draft: readonly string[] = []
    for (const id of ids(1, 2, 3, 4, 5)) {
      const result = addWish(draft, id)
      expect(result.ok).toBe(true)
      if (result.ok) draft = result.draft
    }
    expect(draft).toHaveLength(5)
    expect(addWish(draft, ids(6)[0])).toEqual({ ok: false, error: draftErrors.full })
  })

  it('refuse les doublons à l’ajout et au remplacement', () => {
    expect(addWish(ids(1), ids(1)[0])).toEqual({ ok: false, error: draftErrors.duplicate })
    expect(replaceWish(ids(1, 2), 1, ids(1)[0])).toEqual({
      ok: false,
      error: draftErrors.duplicate,
    })
    expect(replaceWish(ids(1, 2), 1, ids(2)[0])).toEqual({ ok: true, draft: ids(1, 2) })
    expect(addWish([], null)).toEqual({ ok: false, error: draftErrors.empty })
  })

  it('déplace sans sortir des bornes et retire', () => {
    expect(moveWish(ids(1, 2, 3), 0, -1)).toEqual({ ok: true, draft: ids(1, 2, 3) })
    expect(moveWish(ids(1, 2, 3), 2, 1)).toEqual({ ok: true, draft: ids(1, 2, 3) })
    expect(moveWish(ids(1, 2, 3), 2, -1)).toEqual({ ok: true, draft: ids(1, 3, 2) })
    expect(removeWish(ids(1), 0)).toEqual({ ok: true, draft: [] })
  })

  it('n’autorise la validation qu’avec exactement 5 vœux distincts', () => {
    expect(canSubmit([])).toBe(false)
    expect(canSubmit(ids(1))).toBe(false)
    expect(canSubmit(ids(1, 2, 3, 4))).toBe(false)
    expect(canSubmit(ids(1, 2, 3, 4, 5))).toBe(true)
    expect(canSubmit(ids(1, 2, 3, 4, 4))).toBe(false)
    expect(canSubmit(ids(1, 2, 3, 4, 5, 6))).toBe(false)
  })
})

describe('WEB-12 — contrôles côté API mock', () => {
  it('accepte 0, 1 et 5 vœux en brouillon, refuse 6, les doublons et les inconnus', async () => {
    const api = mock()
    for (const count of [0, 1, 5]) {
      await expect(
        api.wishes.replaceMine(toWishInputs(ids(1, 2, 3, 4, 5).slice(0, count))),
      ).resolves.toHaveLength(count)
    }
    await expect(api.wishes.replaceMine(toWishInputs(ids(1, 2, 3, 4, 5, 6)))).rejects.toMatchObject(
      { status: 422, code: 'TOO_MANY_WISHES' },
    )
    await expect(api.wishes.replaceMine(toWishInputs(ids(1, 1)))).rejects.toMatchObject({
      status: 422,
      code: 'DUPLICATE_WISH',
    })
    await expect(api.wishes.replaceMine(toWishInputs(['inconnue']))).rejects.toMatchObject({
      code: 'UNKNOWN_UNIVERSITY',
    })
    await expect(
      api.wishes.replaceMine([{ universityId: ids(1)[0], rank: 2 }]),
    ).rejects.toMatchObject({ code: 'INVALID_RANKS' })
  })

  it('exige exactement 5 vœux pour valider, puis repasse en brouillon après modification', async () => {
    const api = mock()
    for (const count of [0, 1, 4]) {
      await api.wishes.replaceMine(toWishInputs(ids(1, 2, 3, 4).slice(0, count)))
      await expect(api.wishes.submitMine()).rejects.toMatchObject({
        status: 422,
        code: 'WISHES_INCOMPLETE',
      })
    }
    await api.wishes.replaceMine(toWishInputs(ids(1, 2, 3, 4, 5)))
    expect((await api.wishes.submitMine()).submittedAt).not.toBeNull()
    await api.wishes.replaceMine(toWishInputs(ids(2, 1, 3, 4, 5)))
    expect((await api.wishes.getStatus()).submittedAt).toBeNull()
  })

  it('persiste les vœux dans le stockage (rafraîchissement) et refuse un étudiant inéligible', async () => {
    await mock().wishes.replaceMine(toWishInputs(ids(9, 8)))
    // Nouvelle instance = page rechargée : même stockage, mêmes vœux.
    expect((await mock().wishes.listMine()).map((wish) => wish.universityId)).toEqual(ids(9, 8))

    const ineligible = mock({ eligible: false })
    expect((await ineligible.wishes.getStatus()).eligible).toBe(false)
    await expect(ineligible.wishes.replaceMine([])).rejects.toMatchObject({
      status: 403,
      code: 'NOT_ELIGIBLE',
    })
    const late = mock({ wishesDeadline: '2020-01-01T00:00:00Z' })
    await expect(late.wishes.submitMine()).rejects.toMatchObject({
      status: 409,
      code: 'DEADLINE_PASSED',
    })
  })
})

describe('WEB-12 — page « Mes vœux »', () => {
  it('affiche les vœux enregistrés dans l’ordre, avec leur rang', async () => {
    await openWishes()
    expect(names()).toEqual([
      'Université fictive de Valmont',
      'École polytechnique fictive de Lisandre',
    ])
    expect(screen.getByText('2 vœux sur 5')).toBeInTheDocument()
    expect(screen.getByText('Non validés')).toBeInTheDocument()
  })

  it('réordonne avec Monter / Descendre, garde le focus et annonce le déplacement', async () => {
    const { user } = await openWishes()
    expect(
      screen.getByRole('button', { name: 'Monter Université fictive de Valmont' }),
    ).toBeDisabled()
    screen.getByRole('button', { name: 'Descendre Université fictive de Valmont' }).focus()
    await user.keyboard('{Enter}')
    expect(names()).toEqual([
      'École polytechnique fictive de Lisandre',
      'Université fictive de Valmont',
    ])
    // « Descendre » devient inactif en fin de liste : le focus passe sur « Monter » du même vœu.
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Monter Université fictive de Valmont' }),
      ).toHaveFocus(),
    )
    expect(screen.getByText(/Valmont : nouvelle position 2 sur 2/)).toBeInTheDocument()
    expect(screen.getByText('Modifications non enregistrées')).toBeInTheDocument()
  })

  it('gère la limite 0 : liste vide, focus sur l’ajout, brouillon vide enregistrable', async () => {
    const api = mock()
    const replace = vi.spyOn(api.wishes, 'replaceMine')
    const { user } = await openWishes(api)
    await user.click(screen.getByRole('button', { name: 'Retirer Université fictive de Valmont' }))
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Retirer École polytechnique fictive de Lisandre' }),
      ).toHaveFocus(),
    )
    await user.click(
      screen.getByRole('button', { name: 'Retirer École polytechnique fictive de Lisandre' }),
    )
    expect(screen.getByText(/Aucun vœu pour le moment/)).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Destination à ajouter/ })).toHaveFocus(),
    )

    await user.click(screen.getByRole('button', { name: 'Enregistrer le brouillon' }))
    expect(await screen.findByText(/Brouillon enregistré \(0 vœu sur 5\)/)).toBeInTheDocument()
    expect(replace).toHaveBeenLastCalledWith([])

    await user.click(screen.getByRole('button', { name: 'Valider mes 5 vœux' }))
    expect(screen.getByText(/exige exactement 5 vœux \(actuellement 0\)/)).toBeInTheDocument()
  })

  it('gère les limites 1, 5 et 6 et n’offre jamais de doublon', async () => {
    const api = mock()
    await api.wishes.replaceMine(toWishInputs(ids(1)))
    const { user } = await openWishes(api)
    expect(screen.getByText('1 vœu sur 5')).toBeInTheDocument()

    const select = screen.getByRole('combobox', { name: /Destination à ajouter/ })
    const offered = within(select)
      .getAllByRole('option')
      .map((option) => (option as HTMLOptionElement).value)
    expect(offered).not.toContain(ids(1)[0])

    for (const id of ids(2, 3, 4, 5)) {
      await user.selectOptions(select, id)
      await user.click(screen.getByRole('button', { name: 'Ajouter au brouillon' }))
    }
    expect(screen.getByText('5 vœux sur 5')).toBeInTheDocument()
    // 6ᵉ vœu impossible : sélecteur et bouton désactivés, explication affichée.
    expect(screen.getByText(/Maximum atteint : 5 vœux/)).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: /Destination à ajouter/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Ajouter au brouillon' })).toBeDisabled()
    expect(new Set(names()).size).toBe(5)
  })

  it('remplace une destination en conservant son rang', async () => {
    const { user } = await openWishes()
    await user.click(
      screen.getByRole('button', { name: 'Remplacer Université fictive de Valmont' }),
    )
    const select = screen.getByRole('combobox', {
      name: /Remplacer « Université fictive de Valmont » par/,
    })
    expect(within(select).queryByRole('option', { name: /Lisandre/ })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Confirmer le remplacement' }))
    expect(screen.getByText('Choisissez une destination.')).toBeInTheDocument()
    await user.selectOptions(select, 'uni-fictive-02')
    await user.click(screen.getByRole('button', { name: 'Confirmer le remplacement' }))
    expect(names()).toEqual([
      'Institut fictif de Norhaven',
      'École polytechnique fictive de Lisandre',
    ])
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Remplacer Institut fictif de Norhaven' }),
      ).toHaveFocus(),
    )
  })

  it('enregistre, retrouve l’ordre après rafraîchissement, puis valide exactement 5 vœux', async () => {
    const api = mock()
    await api.wishes.replaceMine(toWishInputs(ids(1, 2, 3, 4)))
    const first = await openWishes(api)
    await first.user.click(
      screen.getByRole('button', { name: 'Monter Université fictive d’Aurelburg' }),
    )
    await first.user.click(screen.getByRole('button', { name: 'Enregistrer le brouillon' }))
    expect(await screen.findByText(/Brouillon enregistré \(4 vœux sur 5\)/)).toBeInTheDocument()
    first.unmount()

    // Rafraîchissement : nouvelle application, même stockage mock.
    const { user } = await openWishes(mock())
    expect(names()).toEqual([
      'Université fictive de Valmont',
      'Institut fictif de Norhaven',
      'Université fictive d’Aurelburg',
      'École polytechnique fictive de Lisandre',
    ])
    await user.click(screen.getByRole('button', { name: 'Valider mes 5 vœux' }))
    expect(screen.getByText(/actuellement 4/)).toBeInTheDocument()

    await user.selectOptions(
      screen.getByRole('combobox', { name: /Destination à ajouter/ }),
      'uni-fictive-05',
    )
    await user.click(screen.getByRole('button', { name: 'Ajouter au brouillon' }))
    await user.click(screen.getByRole('button', { name: 'Valider mes 5 vœux' }))
    const dialog = screen.getByRole('dialog', { name: 'Valider vos 5 vœux ?' })
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(5)
    await user.click(within(dialog).getByRole('button', { name: 'Confirmer la validation' }))
    expect(await screen.findByText('Vos 5 vœux sont validés.')).toBeInTheDocument()
    expect(screen.getByText(/^Validés le/)).toBeInTheDocument()
    expect((await mock().wishes.getStatus()).submittedAt).not.toBeNull()
  })

  it('conserve le brouillon après une erreur réseau et permet de réessayer', async () => {
    const base = mock()
    let down = true
    const api: EpiMobilityApi = {
      ...base,
      wishes: {
        ...base.wishes,
        replaceMine: (input, options) =>
          down
            ? Promise.reject(
                new ApiError({ kind: 'network', message: 'Impossible de joindre le serveur.' }),
              )
            : base.wishes.replaceMine(input, options),
      },
    }
    const { user } = await openWishes(api)
    await user.click(
      screen.getByRole('button', { name: 'Descendre Université fictive de Valmont' }),
    )
    await user.click(screen.getByRole('button', { name: 'Enregistrer le brouillon' }))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Impossible de joindre le serveur.')
    expect(alert).toHaveTextContent('Vos modifications sont conservées')
    expect(names()[0]).toBe('École polytechnique fictive de Lisandre')
    expect(screen.getByText('Modifications non enregistrées')).toBeInTheDocument()

    down = false
    await user.click(screen.getByRole('button', { name: 'Enregistrer le brouillon' }))
    expect(await screen.findByText(/Brouillon enregistré/)).toBeInTheDocument()
    expect(screen.queryByText('Modifications non enregistrées')).not.toBeInTheDocument()
  })

  it('signale une erreur de validation renvoyée par le serveur', async () => {
    const base = mock()
    await base.wishes.replaceMine(toWishInputs(ids(1, 2, 3, 4, 5)))
    const api: EpiMobilityApi = {
      ...base,
      wishes: {
        ...base.wishes,
        submitMine: () =>
          Promise.reject(
            new ApiError({
              kind: 'http',
              status: 409,
              code: 'DEADLINE_PASSED',
              message:
                'Cette action entre en conflit avec une modification récente. Rechargez la page.',
              fieldErrors: [
                { field: 'wishes', message: 'La date limite de la campagne est dépassée.' },
              ],
            }),
          ),
      },
    }
    const { user } = await openWishes(api)
    await user.click(screen.getByRole('button', { name: 'Valider mes 5 vœux' }))
    await user.click(screen.getByRole('button', { name: 'Confirmer la validation' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La date limite de la campagne est dépassée.',
    )
  })

  it('affiche les vœux en lecture seule pour un étudiant inéligible', async () => {
    await openWishes(mock({ eligible: false }))
    expect(screen.getByText('Vous n’êtes pas éligible à cette campagne')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Monter|Descendre|Retirer|Valider/ })).toBeNull()
    expect(screen.queryByRole('combobox', { name: /Destination à ajouter/ })).toBeNull()
  })

  it('permet de relancer un chargement en échec', async () => {
    const base = mock()
    let down = true
    const api: EpiMobilityApi = {
      ...base,
      wishes: {
        ...base.wishes,
        getStatus: (options) =>
          down
            ? Promise.reject(
                new ApiError({ kind: 'timeout', message: 'Le serveur met trop de temps.' }),
              )
            : base.wishes.getStatus(options),
      },
    }
    const { user } = renderRoute(paths.student.wishes, { role: 'student', api })
    expect(await screen.findByRole('alert')).toHaveTextContent('Le serveur met trop de temps.')
    down = false
    await user.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByText('2 vœux sur 5')).toBeInTheDocument()
  })

  it('n’a aucune violation axe détectable', async () => {
    const { container } = await openWishes()
    await expectNoAxeViolations(container)
  })

  it('n’affiche pas « Ajouter à mes vœux » sur une fiche pour un étudiant inéligible ou hors délai', async () => {
    renderRoute(paths.student.university('uni-fictive-02'), {
      role: 'student',
      api: mock({ eligible: false }),
    })
    expect(await screen.findByText(/n’êtes pas éligible à cette campagne/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ajouter à mes vœux' })).toBeNull()
  })

  it('n’affiche pas « Ajouter à mes vœux » après la date limite', async () => {
    renderRoute(paths.student.university('uni-fictive-02'), {
      role: 'student',
      api: mock({ wishesDeadline: '2020-01-01T00:00:00Z' }),
    })
    expect(await screen.findByText(/date limite de la campagne est dépassée/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ajouter à mes vœux' })).toBeNull()
  })
})
