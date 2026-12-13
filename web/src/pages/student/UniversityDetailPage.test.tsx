import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { paths } from '@/app/paths'
import { catalogueReturnUrl } from '@/features/catalogue/catalogueReturn'
import { isImageDisplayable } from '@/features/catalogue/imagePolicy'
import { createMockApi } from '@/services/api/mockApi'
import type { EpiMobilityApi } from '@/services/api/types'
import { ApiError } from '@/services/http/ApiError'
import type { University, Wish } from '@/types/domain'
import { expectNoAxeViolations } from '@/test/axe'
import { renderRoute } from '@/test/renderRoute'

const mock = () => createMockApi({ latencyMs: 0, storage: null })

/** Établissement « réel » de test, injecté uniquement dans ce fichier (jamais dans le mock). */
async function realUniversity(overrides: Partial<University> = {}): Promise<University> {
  const base = await mock().universities.get('uni-fictive-02')
  return {
    ...base,
    id: 'uni-reelle-test',
    name: 'Établissement réel de test',
    isFictional: false,
    sourceUrl: 'https://example.org/fiche',
    sources: [
      {
        label: 'Fiche officielle (exemple)',
        url: 'https://example.org/officiel',
        consultedOn: '2026-12-01',
      },
    ],
    image: {
      src: '/illustrations/exemple.svg',
      alt: 'Bâtiment moderne au bord d’un lac',
      author: 'Auteur Exemple',
      license: 'CC BY 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
      sourceUrl: 'https://example.org/image',
    },
    ...overrides,
  }
}

function withUniversity(university: University): EpiMobilityApi {
  const base = mock()
  return {
    ...base,
    universities: {
      ...base.universities,
      get: async (id) => (id === university.id ? university : base.universities.get(id)),
    },
  }
}

describe('WEB-10 — accès à la fiche et retour au catalogue', () => {
  it('ouvre la fiche depuis une carte puis revient au catalogue avec les filtres', async () => {
    const { user, router } = renderRoute(`${paths.student.catalogue}?continent=europe&cout=high`, {
      role: 'student',
      api: mock(),
    })
    await user.click(
      await screen.findByRole('link', { name: 'Voir la fiche de Institut fictif de Norhaven' }),
    )
    expect(await screen.findByRole('heading', { level: 1, name: 'Institut fictif de Norhaven' }))
    expect(router.state.location.pathname).toBe(paths.student.university('uni-fictive-02'))
    expect(document.title).toBe('Fiche destination · EpiMobility · Institut Orivane')
    const breadcrumb = screen.getByRole('navigation', { name: 'Fil d’Ariane' })
    expect(within(breadcrumb).getByRole('link', { name: 'Catalogue' })).toBeInTheDocument()
    expect(within(breadcrumb).getByText('Fiche destination')).toHaveAttribute(
      'aria-current',
      'page',
    )

    await user.click(
      screen.getByRole('link', { name: /Retour au catalogue \(filtres conservés\)/ }),
    )
    await waitFor(() => expect(router.state.location.search).toBe('?continent=europe&cout=high'))
    expect(await screen.findByRole('combobox', { name: 'Continent' })).toHaveValue('europe')
  })

  it('conserve les filtres de retour après un rechargement de la fiche', async () => {
    renderRoute(
      {
        pathname: paths.student.university('uni-fictive-05'),
        state: { catalogueSearch: '?q=kaira&page=1' },
      },
      { role: 'student', api: mock() },
    )
    expect(
      await screen.findByRole('link', { name: /Retour au catalogue \(filtres conservés\)/ }),
    ).toHaveAttribute('href', `${paths.student.catalogue}?q=kaira`)
  })

  it('assainit un état de retour falsifié et gère l’accès direct', () => {
    expect(catalogueReturnUrl({ catalogueSearch: '?continent=mars&q=x&evil=%3Cscript%3E' })).toBe(
      `${paths.student.catalogue}?q=x`,
    )
    expect(catalogueReturnUrl({ catalogueSearch: 42 })).toBe(paths.student.catalogue)
    expect(catalogueReturnUrl(null)).toBe(paths.student.catalogue)
  })

  it('affiche une fiche introuvable sans proposer de relance inutile', async () => {
    renderRoute(paths.student.university('inconnue'), { role: 'student', api: mock() })
    expect(await screen.findByRole('heading', { level: 1, name: 'Destination introuvable' }))
    expect(screen.queryByRole('button', { name: 'Réessayer' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Revenir au catalogue' })).toBeInTheDocument()
  })

  it('permet de relancer après une erreur réseau', async () => {
    const base = mock()
    let down = true
    const api: EpiMobilityApi = {
      ...base,
      universities: {
        ...base.universities,
        get: (id, options) =>
          down
            ? Promise.reject(new ApiError({ kind: 'network', message: 'Serveur injoignable.' }))
            : base.universities.get(id, options),
      },
    }
    const { user } = renderRoute(paths.student.university('uni-fictive-01'), {
      role: 'student',
      api,
    })
    expect(await screen.findByRole('alert')).toHaveTextContent('Serveur injoignable.')
    down = false
    await user.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Université fictive de Valmont' }))
  })
})

describe('WEB-10 — contenu de la fiche', () => {
  it('présente toutes les rubriques d’un établissement fictif, sans source ni image', async () => {
    renderRoute(paths.student.university('uni-fictive-01'), { role: 'student', api: mock() })
    await screen.findByRole('heading', { level: 1, name: 'Université fictive de Valmont' })
    for (const name of [
      'Présentation',
      'Disciplines',
      'Langues et conditions d’accès',
      'Séjour, coût de la vie et frais',
      'Localisation',
      'Sources',
      'Mes vœux',
    ]) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument()
    }
    expect(screen.getByText(/Aucune source : établissement/)).toBeInTheDocument()
    expect(screen.getByText('Établissement fictif')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /./ })).not.toBeInTheDocument()
    expect(screen.queryByRole('figure')).not.toBeInTheDocument()
    expect(screen.getByText('Génie logiciel')).toBeInTheDocument()
    expect(screen.getByText(/Un semestre ou Une année/)).toBeInTheDocument()
  })

  it('signale les informations manquantes et les coordonnées invalides', async () => {
    // uni-fictive-20 : conditions d'accès et frais absents ; uni-fictive-50 : latitude 95.
    renderRoute(paths.student.university('uni-fictive-20'), { role: 'student', api: mock() })
    await screen.findByRole('heading', { level: 1, name: /\(20\)/ })
    expect(screen.getAllByText('Non renseigné').length).toBeGreaterThanOrEqual(2)

    renderRoute(paths.student.university('uni-fictive-50'), { role: 'student', api: mock() })
    expect(await screen.findByText('Coordonnées invalides (non affichées)')).toBeInTheDocument()
  })

  it('affiche sources consultables et image avec licence, auteur et alternative', async () => {
    const university = await realUniversity()
    renderRoute(paths.student.university(university.id), {
      role: 'student',
      api: withUniversity(university),
    })
    const source = await screen.findByRole('link', { name: /Fiche officielle \(exemple\)/ })
    expect(source).toHaveAttribute('href', 'https://example.org/officiel')
    expect(source).toHaveAttribute('rel', 'noopener noreferrer')
    expect(source).toHaveAccessibleName(/s’ouvre dans un nouvel onglet/)
    expect(screen.getByText('01/12/2026')).toBeInTheDocument()

    const image = screen.getByRole('img', { name: 'Bâtiment moderne au bord d’un lac' })
    expect(image).toHaveAttribute('src', '/illustrations/exemple.svg')
    const caption = image.closest('figure')!
    expect(caption).toHaveTextContent('Auteur Exemple')
    expect(within(caption).getByRole('link', { name: /CC BY 4\.0/ })).toBeInTheDocument()
    expect(screen.queryByText('Établissement fictif')).not.toBeInTheDocument()
  })

  it('avertit lorsqu’un établissement réel n’indique aucune source', async () => {
    const university = await realUniversity({ sources: [], sourceUrl: null, image: null })
    renderRoute(paths.student.university(university.id), {
      role: 'student',
      api: withUniversity(university),
    })
    expect(await screen.findByText('Sources non communiquées')).toBeInTheDocument()
  })

  it('refuse une image incomplète ou externe', async () => {
    const image = (await realUniversity()).image!
    expect(isImageDisplayable(image)).toBe(true)
    expect(isImageDisplayable(null)).toBe(false)
    expect(isImageDisplayable({ ...image, alt: '  ' })).toBe(false)
    expect(isImageDisplayable({ ...image, license: '' })).toBe(false)
    expect(isImageDisplayable({ ...image, author: '' })).toBe(false)
    expect(isImageDisplayable({ ...image, sourceUrl: 'javascript:alert(1)' })).toBe(false)
    expect(isImageDisplayable({ ...image, src: 'https://cdn.example.org/logo.png' })).toBe(false)
    expect(isImageDisplayable({ ...image, src: '//cdn.example.org/logo.png' })).toBe(false)
  })

  it('n’a aucune violation axe détectable', async () => {
    const university = await realUniversity()
    const { container } = renderRoute(paths.student.university(university.id), {
      role: 'student',
      api: withUniversity(university),
    })
    await screen.findByRole('button', { name: 'Ajouter à mes vœux' })
    await expectNoAxeViolations(container)
  })
})

describe('WEB-10 — ajout aux vœux depuis la fiche', () => {
  it('ajoute la destination en fin de liste et déplace le focus sur le statut', async () => {
    const api = mock()
    const replace = vi.spyOn(api.wishes, 'replaceMine')
    const { user } = renderRoute(paths.student.university('uni-fictive-02'), {
      role: 'student',
      api,
    })
    expect(await screen.findByText('2 vœux sur 5 enregistrés.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Ajouter à mes vœux' }))

    expect(await screen.findByText(/ajoutée à vos vœux en position 3/)).toBeInTheDocument()
    expect(replace).toHaveBeenCalledWith([
      { universityId: 'uni-fictive-01', rank: 1 },
      { universityId: 'uni-fictive-03', rank: 2 },
      { universityId: 'uni-fictive-02', rank: 3 },
    ])
    const status = screen.getByText('Déjà dans vos vœux').closest('p')!
    expect(status).toHaveTextContent('position 3 sur 3')
    await waitFor(() => expect(status).toHaveFocus())
  })

  it('indique une destination déjà présente (aucun doublon possible)', async () => {
    renderRoute(paths.student.university('uni-fictive-03'), { role: 'student', api: mock() })
    const status = (await screen.findByText('Déjà dans vos vœux')).closest('p')!
    expect(status).toHaveTextContent('position 2 sur 2')
    expect(screen.queryByRole('button', { name: 'Ajouter à mes vœux' })).not.toBeInTheDocument()
  })

  it('bloque l’ajout quand cinq vœux sont déjà enregistrés', async () => {
    const base = mock()
    const five: Wish[] = [11, 12, 13, 14, 15].map((n, index) => ({
      id: `w${n}`,
      studentId: 'stu-demo-01',
      universityId: `uni-fictive-${n}`,
      rank: index + 1,
      createdAt: '2026-11-02T09:00:00Z',
      updatedAt: '2026-11-02T09:00:00Z',
    }))
    const api: EpiMobilityApi = { ...base, wishes: { ...base.wishes, listMine: async () => five } }
    renderRoute(paths.student.university('uni-fictive-02'), { role: 'student', api })
    expect(await screen.findByText(/Vous avez déjà 5 vœux/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ajouter à mes vœux' })).not.toBeInTheDocument()
  })

  it('signale un échec d’enregistrement et laisse réessayer', async () => {
    const base = mock()
    const api: EpiMobilityApi = {
      ...base,
      wishes: {
        ...base.wishes,
        replaceMine: () =>
          Promise.reject(
            new ApiError({ kind: 'network', message: 'Impossible de joindre le serveur.' }),
          ),
      },
    }
    const { user } = renderRoute(paths.student.university('uni-fictive-02'), {
      role: 'student',
      api,
    })
    await user.click(await screen.findByRole('button', { name: 'Ajouter à mes vœux' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de joindre le serveur.')
    expect(screen.getByRole('button', { name: 'Ajouter à mes vœux' })).toBeEnabled()
  })
})
