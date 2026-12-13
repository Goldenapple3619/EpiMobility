import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { paths } from '@/app/paths'
import { createMockApi } from '@/services/api/mockApi'
import type { EpiMobilityApi } from '@/services/api/types'
import { ApiError } from '@/services/http/ApiError'
import type { University } from '@/types/domain'
import { expectNoAxeViolations } from '@/test/axe'
import { renderRoute } from '@/test/renderRoute'
import { projectPoint, WIDTH, HEIGHT } from './mapProjection'
import { toMapPoints } from './mapPoints'

const mock = () => createMockApi({ latencyMs: 0, storage: null })

async function hundredUniversities(): Promise<readonly University[]> {
  return (await mock().universities.list({ pageSize: 100 })).items
}

function apiWith(universities: readonly University[]): EpiMobilityApi {
  const base = mock()
  return {
    ...base,
    universities: {
      ...base.universities,
      list: async ({ page = 1, pageSize = 20 } = {}) => ({
        items: universities.slice((page - 1) * pageSize, page * pageSize),
        page,
        pageSize,
        totalItems: universities.length,
        totalPages: Math.max(1, Math.ceil(universities.length / pageSize)),
      }),
    },
  }
}

async function markers() {
  await waitFor(() => expect(screen.getAllByTestId('map-marker').length).toBeGreaterThan(0))
  return screen.getAllByTestId('map-marker')
}

describe('WEB-11 — validation des coordonnées', () => {
  it('exclut les coordonnées absentes ou invalides et garde les valides', async () => {
    const [base] = await hundredUniversities()
    const cases: University['coordinates'][] = [
      null,
      { latitude: 95, longitude: 10 },
      { latitude: 10, longitude: 200 },
      { latitude: Number.NaN, longitude: 0 },
      { latitude: 0, longitude: Number.POSITIVE_INFINITY },
      { latitude: '45', longitude: 2 } as unknown as University['coordinates'],
      { latitude: -90, longitude: -180 },
      { latitude: 90, longitude: 180 },
    ]
    const universities = cases.map((coordinates, index) => ({
      ...base,
      id: `cas-${index}`,
      coordinates,
    }))
    const { points, excluded } = toMapPoints(universities)
    expect(points.map((point) => point.id)).toEqual(['cas-6', 'cas-7'])
    expect(excluded.map((item) => item.reason)).toEqual([
      'missing',
      'invalid',
      'invalid',
      'invalid',
      'invalid',
      'invalid',
    ])
  })

  it('projette 100 points valides dans le cadre de la carte', async () => {
    const valid = (await hundredUniversities()).map((university, index) => ({
      ...university,
      coordinates: { latitude: -80 + (index * 160) / 99, longitude: -179 + (index * 358) / 99 },
    }))
    const { points } = toMapPoints(valid)
    expect(points).toHaveLength(100)
    for (const point of points) {
      const xy = projectPoint(point)
      expect(xy).not.toBeNull()
      expect(xy![0]).toBeGreaterThanOrEqual(0)
      expect(xy![0]).toBeLessThanOrEqual(WIDTH)
      expect(xy![1]).toBeGreaterThanOrEqual(0)
      expect(xy![1]).toBeLessThanOrEqual(HEIGHT)
    }
  })
})

describe('WEB-11 — vue carte du catalogue', () => {
  it('bascule vers la carte, affiche 91 marqueurs et liste les 9 destinations sans position', async () => {
    const { user, router } = renderRoute(paths.student.catalogue, { role: 'student', api: mock() })
    await screen.findByText('100 destinations trouvées.')
    await user.click(screen.getByRole('button', { name: 'Carte' }))
    await waitFor(() => expect(router.state.location.search).toBe('?vue=carte'))
    expect(screen.getByRole('button', { name: 'Carte' })).toHaveAttribute('aria-pressed', 'true')

    expect(await markers()).toHaveLength(91)
    expect(
      screen.getByText(/9 destinations sans coordonnées valides ne figurent pas sur la carte/),
    ).toBeInTheDocument()
    const list = screen.getByRole('region', { name: 'Liste des destinations (100)' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(100)
    expect(within(list).getAllByText('(position non disponible)')).toHaveLength(9)
    expect(screen.queryByRole('navigation', { name: 'Pagination du catalogue' })).toBeNull()
  })

  it('affiche 100 marqueurs pour 100 coordonnées valides', async () => {
    const valid = (await hundredUniversities()).map((university, index) => ({
      ...university,
      coordinates: { latitude: -60 + index, longitude: -170 + index * 3.4 },
    }))
    renderRoute(`${paths.student.catalogue}?vue=carte`, { role: 'student', api: apiWith(valid) })
    expect(await markers()).toHaveLength(100)
    expect(screen.queryByText(/sans coordonnées valides/)).not.toBeInTheDocument()
  })

  it('applique les filtres à la carte et à la liste', async () => {
    const { user } = renderRoute(`${paths.student.catalogue}?vue=carte`, {
      role: 'student',
      api: mock(),
    })
    await markers()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Continent' }), 'oceania')
    await waitFor(() =>
      expect(screen.getByRole('region', { name: /Liste des destinations/ })).toHaveAccessibleName(
        /Liste des destinations \(\d+\)/,
      ),
    )
    const list = screen.getByRole('region', { name: /Liste des destinations/ })
    await waitFor(() => {
      const items = within(list).getAllByRole('listitem')
      for (const item of items) expect(item).toHaveTextContent(/Australie|Nouvelle-Zélande/)
      const withoutPosition = within(list).queryAllByText('(position non disponible)').length
      expect(screen.getAllByTestId('map-marker')).toHaveLength(items.length - withoutPosition)
    })
  })

  it('mène à la fiche depuis un marqueur et revient sur la carte filtrée', async () => {
    const { user, router } = renderRoute(`${paths.student.catalogue}?continent=asia&vue=carte`, {
      role: 'student',
      api: mock(),
    })
    const [first] = await markers()
    expect(first).toHaveAccessibleName(/: voir la fiche$/)
    await user.click(first)
    await waitFor(() =>
      expect(router.state.location.pathname).toMatch(/^\/etudiant\/catalogue\/uni-fictive-/),
    )
    const back = await screen.findByRole('link', { name: /Retour au catalogue/ })
    expect(back).toHaveAttribute('href', `${paths.student.catalogue}?continent=asia&vue=carte`)
  })

  it('propose un lien pour passer la carte vers la liste accessible', async () => {
    renderRoute(`${paths.student.catalogue}?vue=carte`, { role: 'student', api: mock() })
    await markers()
    const skip = screen.getByRole('link', { name: /Passer la carte/ })
    expect(skip).toHaveAttribute('href', '#catalogue-map-list')
    expect(document.getElementById('catalogue-map-list')?.tagName).toBe('OL')
  })

  it('déplace et zoome la carte au clavier et avec les boutons', async () => {
    const { user } = renderRoute(`${paths.student.catalogue}?vue=carte`, {
      role: 'student',
      api: mock(),
    })
    await markers()
    const map = screen.getByRole('group', { name: /Carte du monde : 91 destinations/ })
    const initial = map.getAttribute('viewBox')
    expect(screen.getByRole('button', { name: 'Zoom arrière' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Zoom avant' }))
    const zoomed = map.getAttribute('viewBox')
    expect(zoomed).not.toBe(initial)
    map.focus()
    await user.keyboard('{ArrowRight}')
    expect(map.getAttribute('viewBox')).not.toBe(zoomed)
    await user.click(screen.getByRole('button', { name: 'Recentrer' }))
    expect(map.getAttribute('viewBox')).toBe(initial)
  })

  it('signale une erreur de chargement et permet de relancer', async () => {
    const base = mock()
    let down = true
    const api: EpiMobilityApi = {
      ...base,
      universities: {
        ...base.universities,
        list: (filters, options) =>
          down
            ? Promise.reject(
                new ApiError({ kind: 'timeout', message: 'Le serveur met trop de temps.' }),
              )
            : base.universities.list(filters, options),
      },
    }
    const { user } = renderRoute(`${paths.student.catalogue}?vue=carte`, { role: 'student', api })
    const errors = await screen.findAllByRole('alert')
    expect(errors[0]).toHaveTextContent('Le serveur met trop de temps.')
    down = false
    await user.click(screen.getAllByRole('button', { name: 'Réessayer' })[0])
    expect(await markers()).toHaveLength(91)
  })

  it('n’utilise aucun style en ligne et n’a aucune violation axe détectable', async () => {
    const { container } = renderRoute(`${paths.student.catalogue}?vue=carte`, {
      role: 'student',
      api: mock(),
    })
    await markers()
    expect(container.querySelectorAll('[style]')).toHaveLength(0)
    await expectNoAxeViolations(container)
  })
})
