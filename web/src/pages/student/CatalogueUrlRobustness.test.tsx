import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { paths } from '@/app/paths'
import { catalogueReturnUrl } from '@/features/catalogue/catalogueReturn'
import { createMockApi } from '@/services/api/mockApi'
import { renderRoute } from '@/test/renderRoute'

const api = () => createMockApi({ latencyMs: 0, storage: null })

describe('Correctif — URL du catalogue piégée ou malformée', () => {
  it('affiche le catalogue complet malgré des propriétés héritées dans l’URL', async () => {
    const { router } = renderRoute(
      `${paths.student.catalogue}?continent=constructor&cout=toString&anglais=__proto__&page=1e3&vue=constructor`,
      { role: 'student', api: api() },
    )
    expect(await screen.findByText('100 destinations trouvées.')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Continent' })).toHaveValue('')
    expect(screen.getByRole('combobox', { name: 'Coût de la vie' })).toHaveValue('')
    expect(screen.getByText('Page 1 sur 9')).toBeInTheDocument()
    expect(screen.queryByText(/function|native code/)).not.toBeInTheDocument()
    expect(router.state.location.pathname).toBe(paths.student.catalogue)
  })

  it('survit à un encodage pourcent invalide', async () => {
    renderRoute(`${paths.student.catalogue}?q=%E0%A4%A&continent=%ZZ&page=%`, {
      role: 'student',
      api: api(),
    })
    // `%E0%A4%A` est décodé en caractères de remplacement : recherche sans résultat, sans erreur.
    expect(await screen.findByText('Aucune destination trouvée')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Continent' })).toHaveValue('')
    expect(screen.queryByRole('button', { name: 'Réessayer' })).not.toBeInTheDocument()
  })

  it('assainit un retour de fiche contenant des propriétés héritées', () => {
    expect(
      catalogueReturnUrl({ catalogueSearch: '?continent=constructor&cout=valueOf&page=0x10' }),
    ).toBe(paths.student.catalogue)
    expect(catalogueReturnUrl({ catalogueSearch: '?continent=asia&vue=toString' })).toBe(
      `${paths.student.catalogue}?continent=asia`,
    )
  })

  it('ignore un code pays ou langue bien formé mais absent des listes', async () => {
    renderRoute(`${paths.student.catalogue}?pays=ZZ&langue=zz&continent=asia`, {
      role: 'student',
      api: api(),
    })
    expect(await screen.findByText('19 destinations trouvées avec 1 filtre.')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Pays' })).toHaveValue('')
    expect(screen.getByRole('combobox', { name: 'Langue d’enseignement' })).toHaveValue('')
    expect(screen.getByText(/\(1 filtre actif\)/)).toBeInTheDocument()
  })
})
