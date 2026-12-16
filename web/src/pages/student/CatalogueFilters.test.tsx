import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { paths } from '@/app/paths'
import { readCriteria, writeCriteria } from '@/features/catalogue/catalogueParams'
import { createMockApi } from '@/services/api/mockApi'
import type { EpiMobilityApi } from '@/services/api/types'
import { ApiError } from '@/services/http/ApiError'
import type { University } from '@/types/domain'
import { expectNoAxeViolations } from '@/test/axe'
import { renderRoute } from '@/test/renderRoute'

const api = () => createMockApi({ latencyMs: 0, storage: null })

function results() {
  return screen.getByRole('region', { name: 'Destinations partenaires (fictives)' })
}

describe('WEB-09 — jeu de 100 établissements de test', () => {
  it('contient 100 établissements fictifs, identifiés comme données de test', async () => {
    const page = await api().universities.list({ pageSize: 100 })
    expect(page.totalItems).toBe(100)
    expect(new Set(page.items.map((university) => university.id)).size).toBe(100)
    for (const university of page.items) {
      expect(university.isFictional).toBe(true)
      expect(university.name).toMatch(/fictif|fictive/i)
      expect(university.sources).toEqual([])
      expect(university.image).toBeNull()
    }
  })

  it('signale les données de test sur la page et sur chaque carte', async () => {
    renderRoute(paths.student.catalogue, { role: 'student', api: api() })
    await screen.findByText('100 destinations trouvées.')
    expect(screen.getByText(/ne constituent pas le catalogue réel/)).toBeInTheDocument()
    expect(within(results()).getAllByText('Fictive · données de test')).toHaveLength(12)
  })
})

describe('WEB-09 — filtres combinables synchronisés avec l’URL', () => {
  it('combine continent, langue, niveau d’anglais et coût, et les écrit dans l’URL', async () => {
    const { user, router } = renderRoute(paths.student.catalogue, { role: 'student', api: api() })
    await screen.findByText('100 destinations trouvées.')

    await user.selectOptions(screen.getByRole('combobox', { name: 'Continent' }), 'europe')
    expect(await screen.findByText('38 destinations trouvées avec 1 filtre.')).toBeInTheDocument()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Langue d’enseignement' }), 'en')
    await user.selectOptions(screen.getByRole('combobox', { name: /Niveau d’anglais/ }), 'B2')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Coût de la vie' }), 'high')

    expect(await screen.findByText('7 destinations trouvées avec 4 filtres.')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?continent=europe&langue=en&anglais=B2&cout=high')
    // Chaque carte affichée respecte tous les critères.
    for (const card of within(results()).getAllByRole('article')) {
      expect(card).toHaveTextContent('Europe')
      expect(card).toHaveTextContent(/anglais/)
      expect(card).toHaveTextContent('Élevé')
      expect(card).toHaveTextContent(/(A2|B1|B2) minimum/)
    }
  })

  it('restaure les filtres depuis une URL partagée et ignore les valeurs invalides', async () => {
    const { router } = renderRoute(
      `${paths.student.catalogue}?q=fictive&continent=asia&pays=JP&anglais=zz&cout=gratuit&page=1`,
      { role: 'student', api: api() },
    )
    await screen.findByText(/destinations? trouvées? pour « fictive » avec 2 filtres\./)
    expect(screen.getByRole('combobox', { name: 'Continent' })).toHaveValue('asia')
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Pays' })).toHaveValue('JP'))
    expect(screen.getByRole('combobox', { name: /Niveau d’anglais/ })).toHaveValue('')
    expect(screen.getByRole('combobox', { name: 'Coût de la vie' })).toHaveValue('')
    expect(screen.getByRole('searchbox', { name: 'Rechercher une destination' })).toHaveValue(
      'fictive',
    )
    for (const card of within(results()).getAllByRole('article')) {
      expect(card).toHaveTextContent('Japon')
    }
    expect(router.state.location.pathname).toBe(paths.student.catalogue)
  })

  it('limite les pays au continent choisi et retire un pays devenu incompatible', async () => {
    const { user, router } = renderRoute(`${paths.student.catalogue}?pays=JP`, {
      role: 'student',
      api: api(),
    })
    await screen.findByText(/avec 1 filtre\./)
    await user.selectOptions(screen.getByRole('combobox', { name: 'Continent' }), 'europe')
    await waitFor(() => expect(router.state.location.search).toBe('?continent=europe'))
    const countries = within(screen.getByRole('combobox', { name: 'Pays' }))
      .getAllByRole('option')
      .map((option) => option.textContent)
    expect(countries).toContain('Allemagne')
    expect(countries).not.toContain('Japon')
  })

  it('revient à la page 1 quand un filtre change et réinitialise tout', async () => {
    const { user, router } = renderRoute(`${paths.student.catalogue}?page=3`, {
      role: 'student',
      api: api(),
    })
    expect(await screen.findByText('Page 3 sur 9')).toBeInTheDocument()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Coût de la vie' }), 'low')
    await waitFor(() => expect(router.state.location.search).toBe('?cout=low'))

    await user.click(screen.getByRole('button', { name: 'Réinitialiser les filtres' }))
    await waitFor(() => expect(router.state.location.search).toBe(''))
    expect(results()).toHaveFocus()
    expect(await screen.findByText('100 destinations trouvées.')).toBeInTheDocument()
  })

  it('propose de réinitialiser quand aucun résultat ne correspond', async () => {
    const { user } = renderRoute(`${paths.student.catalogue}?continent=oceania&langue=fr`, {
      role: 'student',
      api: api(),
    })
    expect(await screen.findByText('Aucune destination trouvée')).toBeInTheDocument()
    await user.click(within(results()).getByRole('button', { name: 'Réinitialiser les filtres' }))
    expect(await screen.findByText('100 destinations trouvées.')).toBeInTheDocument()
  })

  it('gère une page hors limites', async () => {
    const { user, router } = renderRoute(`${paths.student.catalogue}?page=40`, {
      role: 'student',
      api: api(),
    })
    expect(await screen.findByText('Cette page n’existe pas')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Pagination du catalogue' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Revenir à la première page' }))
    await waitFor(() => expect(router.state.location.search).toBe(''))
    expect(await screen.findByText('Page 1 sur 9')).toBeInTheDocument()
  })

  it('garde le catalogue utilisable si les options de filtre échouent', async () => {
    const base = api()
    const failing: EpiMobilityApi = {
      ...base,
      universities: {
        ...base.universities,
        filterOptions: () =>
          Promise.reject(new ApiError({ kind: 'network', message: 'Serveur injoignable.' })),
      },
    }
    renderRoute(paths.student.catalogue, { role: 'student', api: failing })
    expect(await screen.findByText(/n’ont pas pu être chargées/)).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Pays' })).toBeDisabled()
    expect(screen.getByRole('combobox', { name: 'Continent' })).toBeEnabled()
    expect(await screen.findByText('100 destinations trouvées.')).toBeInTheDocument()
  })

  it('envoie les filtres combinés à l’API', async () => {
    const base = api()
    const list = vi.spyOn(base.universities, 'list')
    renderRoute(
      `${paths.student.catalogue}?q=val&continent=europe&langue=de&anglais=C1&cout=moderate&page=2`,
      {
        role: 'student',
        api: base,
      },
    )
    await waitFor(() => expect(list).toHaveBeenCalled())
    expect(list.mock.calls.at(-1)?.[0]).toEqual({
      search: 'val',
      continent: 'europe',
      countryCode: undefined,
      language: 'de',
      englishLevelMax: 'C1',
      costOfLiving: 'moderate',
      page: 2,
      pageSize: 12,
    })
  })
})

describe('WEB-09 — données manquantes', () => {
  it('affiche « Non renseigné » sans inventer de valeur', async () => {
    const base = api()
    const sparse: University = {
      ...(await base.universities.get('uni-fictive-01')),
      id: 'uni-fictive-vide',
      name: 'Université fictive incomplète',
      teachingLanguages: [],
      englishLevel: null,
      costOfLiving: null,
      monthlyBudgetEur: null,
      continent: null,
    }
    const sparseApi: EpiMobilityApi = {
      ...base,
      universities: {
        ...base.universities,
        list: async () => ({
          items: [sparse],
          page: 1,
          pageSize: 12,
          totalItems: 1,
          totalPages: 1,
        }),
      },
    }
    renderRoute(paths.student.catalogue, { role: 'student', api: sparseApi })
    const card = (
      await screen.findByRole('heading', { name: 'Université fictive incomplète' })
    ).closest('article')!
    expect(within(card).getAllByText('Non renseigné')).toHaveLength(3)
  })
})

describe('WEB-09 — paramètres d’URL', () => {
  it('écrit puis relit les critères sans perte', () => {
    const criteria = {
      search: 'val',
      continent: 'asia' as const,
      countryCode: 'KR',
      language: 'ko',
      englishLevelMax: 'B2' as const,
      costOfLiving: 'moderate' as const,
    }
    const params = writeCriteria(criteria, 4)
    expect(params.toString()).toBe(
      'q=val&continent=asia&pays=KR&langue=ko&anglais=B2&cout=moderate&page=4',
    )
    expect(readCriteria(params)).toEqual(criteria)
  })
})

describe('WEB-09 — accessibilité', () => {
  it('n’a aucune violation axe détectable', async () => {
    const { container } = renderRoute(paths.student.catalogue, { role: 'student', api: api() })
    await screen.findByText('100 destinations trouvées.')
    await expectNoAxeViolations(container)
  })
})
