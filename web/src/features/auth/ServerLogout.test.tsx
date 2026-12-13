import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { paths } from '@/app/paths'
import { createMockApi } from '@/services/api/mockApi'
import type { EpiMobilityApi } from '@/services/api/types'
import { ApiError } from '@/services/http/ApiError'
import { demoCredentials, submitLogin } from '@/test/login'
import { renderRoute } from '@/test/renderRoute'
import { SESSION_STORAGE_KEY } from './session'

/** API mock dont la déconnexion échoue tant que `state.failures` > 0. */
function flakyLogoutApi(state: { failures: number; error?: ApiError }) {
  const base = createMockApi({ latencyMs: 0, storage: window.sessionStorage })
  const api: EpiMobilityApi = {
    ...base,
    auth: {
      ...base.auth,
      logout: (options) => {
        if (state.failures > 0) {
          state.failures -= 1
          return Promise.reject(
            state.error ??
              new ApiError({ kind: 'network', message: 'Impossible de joindre le serveur.' }),
          )
        }
        return base.auth.logout(options)
      },
    },
  }
  return api
}

async function loginThenLogout(api: EpiMobilityApi) {
  const view = renderRoute(paths.login, { api })
  await submitLogin(view.user, demoCredentials.student)
  await screen.findByRole('heading', { level: 1, name: 'Tableau de bord' })
  await view.user.click(screen.getByRole('button', { name: 'Se déconnecter' }))
  await waitFor(() => expect(view.router.state.location.pathname).toBe(paths.home))
  return view
}

describe('Correctif — déconnexion en échec réseau', () => {
  it('ne présente pas l’échec comme une déconnexion réussie', async () => {
    await loginThenLogout(flakyLogoutApi({ failures: 1 }))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Déconnexion non confirmée par le serveur')
    expect(alert).toHaveTextContent('peut rester active')
    expect(screen.queryByText('Déconnexion confirmée')).not.toBeInTheDocument()
    // L'interface est bien fermée…
    expect(screen.queryByRole('button', { name: 'Se déconnecter' })).not.toBeInTheDocument()
    // … mais la session « serveur » du mock existe toujours : c'est la réalité affichée.
    expect(window.sessionStorage.getItem(SESSION_STORAGE_KEY)).not.toBeNull()
  })

  it('confirme la déconnexion après une nouvelle tentative réussie', async () => {
    const { user } = await loginThenLogout(flakyLogoutApi({ failures: 1 }))
    await user.click(await screen.findByRole('button', { name: 'Réessayer la déconnexion' }))
    const confirmed = await screen.findByText('Le serveur a bien fermé votre session.')
    expect(screen.queryByText('Déconnexion non confirmée par le serveur')).not.toBeInTheDocument()
    // Le bouton « Réessayer » a disparu : le focus est sur le message, pas sur <body>.
    await waitFor(() => expect(confirmed.closest('.server-logout')).toHaveFocus())
    expect(window.sessionStorage.getItem(SESSION_STORAGE_KEY)).toBeNull()
  })

  it('reste en échec si la nouvelle tentative échoue aussi', async () => {
    const { user } = await loginThenLogout(flakyLogoutApi({ failures: 2 }))
    await user.click(await screen.findByRole('button', { name: 'Réessayer la déconnexion' }))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Réessayer la déconnexion' })).not.toHaveAttribute(
        'aria-busy',
      ),
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Déconnexion non confirmée par le serveur')
    expect(screen.queryByText('Déconnexion confirmée')).not.toBeInTheDocument()
  })

  it('considère un 401 comme une session déjà fermée côté serveur', async () => {
    await loginThenLogout(
      flakyLogoutApi({
        failures: 1,
        error: new ApiError({ kind: 'http', status: 401, message: 'Session expirée.' }),
      }),
    )
    expect(screen.queryByText('Déconnexion non confirmée par le serveur')).not.toBeInTheDocument()
  })

  it('n’affiche aucun avertissement lorsque le serveur confirme', async () => {
    await loginThenLogout(flakyLogoutApi({ failures: 0 }))
    expect(screen.queryByText(/Déconnexion non confirmée|Déconnexion confirmée/)).toBeNull()
    expect(window.sessionStorage.getItem(SESSION_STORAGE_KEY)).toBeNull()
  })

  it('signale aussi l’échec depuis la page de connexion et l’efface à la reconnexion', async () => {
    const { user } = renderRoute(paths.login, {
      role: 'student',
      api: flakyLogoutApi({ failures: 1 }),
    })
    const pageButton = screen
      .getAllByRole('button', { name: 'Se déconnecter' })
      .find((button) => screen.getByRole('main').contains(button))!
    await user.click(pageButton)
    expect(await screen.findByText('Déconnexion non confirmée par le serveur')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('textbox', { name: /Identifiant/ })).toHaveFocus())

    await submitLogin(user, demoCredentials.student)
    await screen.findByRole('heading', { level: 1, name: 'Tableau de bord' })
    expect(screen.queryByText('Déconnexion non confirmée par le serveur')).not.toBeInTheDocument()
  })
})
