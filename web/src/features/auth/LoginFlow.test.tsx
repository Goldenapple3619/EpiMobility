import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { paths } from '@/app/paths'
import { createMockApi } from '@/services/api/mockApi'
import type { EpiMobilityApi } from '@/services/api/types'
import { ApiError } from '@/services/http/ApiError'
import { expectNoAxeViolations } from '@/test/axe'
import { demoCredentials, submitLogin } from '@/test/login'
import { renderRoute } from '@/test/renderRoute'
import { SESSION_STORAGE_KEY } from './session'

function mockApi(overrides: Parameters<typeof createMockApi>[0] = {}) {
  return createMockApi({ latencyMs: 0, storage: window.sessionStorage, ...overrides })
}

describe('WEB-08 — formulaire de connexion', () => {
  it('valide les champs obligatoires sans appeler l’API', async () => {
    const api = mockApi()
    const login = vi.spyOn(api.auth, 'login')
    const { user } = renderRoute(paths.login, { api })
    await user.click(await screen.findByRole('button', { name: 'Se connecter' }))

    const summary = screen.getByRole('alert', { name: /Le formulaire contient des erreurs/ })
    expect(summary).toHaveFocus()
    expect(within(summary).getAllByRole('link')).toHaveLength(2)
    expect(screen.getByRole('textbox', { name: /Identifiant/ })).toBeInvalid()
    expect(screen.getByLabelText(/^Mot de passe/)).toBeInvalid()
    expect(login).not.toHaveBeenCalled()
  })

  it('affiche un message générique identique pour un mot de passe faux ou un compte inconnu', async () => {
    const { user } = renderRoute(paths.login, { api: mockApi() })

    await submitLogin(user, { identifier: 'etudiant.demo', password: 'mauvais' })
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Connexion refusée')
    expect(alert).toHaveTextContent('Identifiant ou mot de passe incorrect.')
    const password = screen.getByLabelText(/^Mot de passe/)
    expect(password).toHaveValue('')
    expect(password).toHaveFocus()

    await submitLogin(user, { identifier: 'compte.inexistant', password: 'x' })
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Identifiant ou mot de passe incorrect.',
    )
  })

  it('indique le chargement pendant la connexion', async () => {
    const { user } = renderRoute(paths.login, { api: mockApi({ latencyMs: 200 }) })
    await submitLogin(user, demoCredentials.student)
    const button = screen.getByRole('button', { name: 'Connexion en cours…' })
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(await screen.findByRole('heading', { name: 'Tableau de bord' }, { timeout: 3000 }))
  })

  it('signale une panne réseau sans détail technique', async () => {
    const base = mockApi()
    const api: EpiMobilityApi = {
      ...base,
      auth: {
        ...base.auth,
        login: () =>
          Promise.reject(
            new ApiError({ kind: 'network', message: 'Impossible de joindre le serveur.' }),
          ),
      },
    }
    const { user } = renderRoute(paths.login, { api })
    await submitLogin(user, demoCredentials.student)
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de joindre le serveur.')
  })

  it('n’a aucune violation axe détectable', async () => {
    const { container } = renderRoute(paths.login, { api: mockApi() })
    await screen.findByRole('textbox', { name: /Identifiant/ })
    await expectNoAxeViolations(container)
  })
})

describe('WEB-08 — profils, redirections et session', () => {
  it('connecte l’étudiant, récupère le profil et ouvre son espace', async () => {
    const api = mockApi()
    const me = vi.spyOn(api.auth, 'me')
    const { user, router } = renderRoute(paths.login, { api })
    await submitLogin(user, demoCredentials.student)
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.student.root))
    await screen.findByRole('heading', { level: 1, name: 'Tableau de bord' })
    expect(me).toHaveBeenCalled()
    expect(screen.getByRole('banner')).toHaveTextContent('Étudiant')
  })

  it('connecte l’administrateur et ouvre l’administration', async () => {
    const { user, router } = renderRoute(paths.login, { api: mockApi() })
    await submitLogin(user, demoCredentials.admin)
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.admin.root))
    expect(
      await screen.findByRole('navigation', { name: 'Navigation de l’administration' }),
    ).toBeInTheDocument()
  })

  it('conserve les paramètres de la page demandée après connexion', async () => {
    const { user, router } = renderRoute(`${paths.student.catalogue}?q=valmont`, {
      api: mockApi(),
    })
    await submitLogin(user, demoCredentials.student)
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.student.catalogue))
    expect(router.state.location.search).toBe('?q=valmont')
  })

  it('retrouve la session après un rechargement (profil relu via l’API)', async () => {
    const api = mockApi()
    const first = renderRoute(paths.login, { api })
    await submitLogin(first.user, demoCredentials.student)
    await waitFor(() => expect(first.router.state.location.pathname).toBe(paths.student.root))
    first.unmount()

    // « Rechargement » : nouvelle application, même stockage, aucune session imposée.
    const second = renderRoute(paths.student.wishes, { api: mockApi() })
    expect(screen.getByText('Vérification de votre session…')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { level: 1, name: 'Mes vœux' })).toBeInTheDocument()
    expect(second.router.state.location.pathname).toBe(paths.student.wishes)
  })

  it('termine une session expirée et ramène à la page après reconnexion', async () => {
    // Horloge réelle décalée : l'échéance annoncée reste dans le futur jusqu'au saut.
    let offset = 0
    const api = mockApi({
      requireSession: true,
      sessionTtlMs: 60_000,
      now: () => Date.now() + offset,
    })
    const { user, router } = renderRoute(paths.login, { api })
    await submitLogin(user, demoCredentials.student)
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.student.root))

    offset += 60_000 // la session simulée expire côté « serveur »
    await user.click(
      within(
        await screen.findByRole('navigation', { name: 'Navigation de l’espace étudiant' }),
      ).getByRole('link', { name: 'Catalogue' }),
    )
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.login))
    const notice = await screen.findByText(/Votre session a expiré/)
    expect(notice.closest('[role="status"]')).toHaveTextContent('Session expirée')

    await submitLogin(user, demoCredentials.student)
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.student.catalogue))
    expect(screen.queryByText(/Votre session a expiré/)).not.toBeInTheDocument()
  })

  it('détecte l’expiration annoncée par le serveur sans action de l’utilisateur', async () => {
    const api = mockApi({ sessionTtlMs: 150 })
    const { user, router } = renderRoute(paths.login, { api })
    await submitLogin(user, demoCredentials.student)
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.student.root))
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.login), {
      timeout: 3000,
    })
    expect(await screen.findByText(/Votre session a expiré/)).toBeInTheDocument()
  })

  it('déconnecte côté serveur et efface la session simulée', async () => {
    const api = mockApi()
    const logout = vi.spyOn(api.auth, 'logout')
    const { user, router } = renderRoute(paths.login, { api })
    await submitLogin(user, demoCredentials.student)
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.student.root))
    await screen.findByRole('heading', { level: 1, name: 'Tableau de bord' })

    await user.click(screen.getByRole('button', { name: 'Se déconnecter' }))
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.home))
    expect(logout).toHaveBeenCalledOnce()
    expect(window.sessionStorage.getItem(SESSION_STORAGE_KEY)).toBeNull()

    await router.navigate(paths.student.root)
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.login))
  })

  it('ferme la session locale même si le serveur ne confirme pas la déconnexion', async () => {
    const base = mockApi()
    const api: EpiMobilityApi = {
      ...base,
      auth: { ...base.auth, logout: () => Promise.reject(new Error('panne')) },
    }
    const { user, router } = renderRoute(paths.student.root, { role: 'student', api })
    await user.click(screen.getByRole('button', { name: 'Se déconnecter' }))
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.home))
    expect(screen.getByRole('link', { name: /Connexion/ })).toBeInTheDocument()
  })
})

describe('WEB-08 — mode http (contrat d’authentification non validé)', () => {
  it('n’appelle aucune route d’authentification et ne stocke rien', async () => {
    const base = createMockApi({ latencyMs: 0, storage: null })
    const api: EpiMobilityApi = { ...base, mode: 'http' }
    const login = vi.spyOn(api.auth, 'login')
    const me = vi.spyOn(api.auth, 'me')
    const { router } = renderRoute(paths.student.root, { api })
    expect(router.state.location.pathname).toBe(paths.login)
    expect(screen.queryByRole('textbox', { name: /Identifiant/ })).not.toBeInTheDocument()
    expect(login).not.toHaveBeenCalled()
    expect(me).not.toHaveBeenCalled()
    expect(window.localStorage.length).toBe(0)
  })
})
