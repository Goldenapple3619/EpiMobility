import { describe, expect, it, vi } from 'vitest'
import { createHttpClient } from '../http/httpClient'
import { ApiError } from '../http/ApiError'
import { createHttpApi } from './httpApi'
import { createMockApi } from './mockApi'
import { DEMO_SESSION_STORAGE_KEY } from './sessionStorageKey'
import { withUnauthorizedHandler } from './withUnauthorizedHandler'

const student = { identifier: 'etudiant.demo', password: 'demo-etudiant-2026' }

describe('Authentification mock', () => {
  it('ouvre une session, renvoie le profil et ne stocke ni mot de passe ni jeton', async () => {
    const api = createMockApi({ latencyMs: 0, storage: window.sessionStorage })
    const user = await api.auth.login(student)
    expect(user).toMatchObject({ role: 'student', id: 'stu-demo-01' })
    expect(user.sessionExpiresAt).not.toBeNull()
    await expect(api.auth.me()).resolves.toMatchObject({ role: 'student' })

    const stored = window.sessionStorage.getItem(DEMO_SESSION_STORAGE_KEY) ?? ''
    expect(stored).not.toContain(student.password)
    expect(stored).not.toMatch(/token/i)
    expect(window.localStorage.length).toBe(0)
  })

  it('répond de la même façon à un identifiant inconnu et à un mot de passe faux', async () => {
    const api = createMockApi({ latencyMs: 0, storage: null })
    const unknown = api.auth.login({ identifier: 'inconnu', password: 'x' })
    const wrong = api.auth.login({ identifier: student.identifier, password: 'faux' })
    for (const attempt of [unknown, wrong]) {
      await expect(attempt).rejects.toMatchObject({
        kind: 'http',
        status: 401,
        code: 'INVALID_CREDENTIALS',
      })
    }
  })

  it('accepte un identifiant saisi avec espaces et majuscules', async () => {
    const api = createMockApi({ latencyMs: 0, storage: null })
    await expect(
      api.auth.login({ identifier: '  Admin.Demo ', password: 'demo-admin-2026' }),
    ).resolves.toMatchObject({ role: 'admin' })
  })

  it('renvoie 401 sans session, puis SESSION_EXPIRED à l’échéance', async () => {
    let clock = 1_000_000
    const api = createMockApi({
      latencyMs: 0,
      storage: null,
      sessionTtlMs: 1000,
      now: () => clock,
    })
    await expect(api.auth.me()).rejects.toMatchObject({ status: 401, code: 'UNAUTHENTICATED' })
    await api.auth.login(student)
    clock += 1000
    await expect(api.auth.me()).rejects.toMatchObject({ status: 401, code: 'SESSION_EXPIRED' })
    // La session expirée est supprimée.
    await expect(api.auth.me()).rejects.toMatchObject({ code: 'UNAUTHENTICATED' })
  })

  it('protège les routes de données lorsque requireSession est actif', async () => {
    const api = createMockApi({ latencyMs: 0, storage: null, requireSession: true })
    await expect(api.universities.list()).rejects.toMatchObject({ status: 401 })
    await api.auth.login(student)
    await expect(api.universities.list()).resolves.toMatchObject({ page: 1 })
    await api.auth.logout()
    await expect(api.wishes.listMine()).rejects.toMatchObject({ status: 401 })
  })

  it('ignore une valeur stockée illisible (ancien format de session)', async () => {
    window.sessionStorage.setItem(DEMO_SESSION_STORAGE_KEY, 'admin')
    const api = createMockApi({ latencyMs: 0, storage: window.sessionStorage })
    await expect(api.auth.me()).rejects.toMatchObject({ status: 401 })
    expect(window.sessionStorage.getItem(DEMO_SESSION_STORAGE_KEY)).toBeNull()
  })
})

describe('Authentification http (adaptateur préparé, contrat non validé)', () => {
  function setup(response: Response) {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(response)
    const api = createHttpApi(createHttpClient({ baseUrl: '/api', timeoutMs: 1000, fetchImpl }))
    return { api, fetchImpl }
  }

  it('envoie les identifiants en POST même origine, sans en-tête Authorization', async () => {
    const user = { id: 'u1', role: 'student', displayName: 'X', sessionExpiresAt: null }
    const { api, fetchImpl } = setup(new Response(JSON.stringify(user), { status: 200 }))
    await expect(api.auth.login(student)).resolves.toEqual(user)
    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe('/api/auth/login')
    expect(init?.method).toBe('POST')
    expect(init?.credentials).toBe('same-origin')
    expect(init?.headers).not.toHaveProperty('Authorization')
    expect(window.localStorage.length).toBe(0)
  })

  it('interroge /auth/me et /auth/logout', async () => {
    const me = setup(new Response('{"id":"u1"}', { status: 200 }))
    await me.api.auth.me()
    expect(me.fetchImpl.mock.calls[0][0]).toBe('/api/auth/me')

    const out = setup(new Response(null, { status: 204 }))
    await expect(out.api.auth.logout()).resolves.toBeUndefined()
    expect(out.fetchImpl.mock.calls[0][0]).toBe('/api/auth/logout')
    expect(out.fetchImpl.mock.calls[0][1]?.method).toBe('POST')
  })
})

describe('withUnauthorizedHandler', () => {
  it('signale un 401 des routes de données et propage l’erreur', async () => {
    const base = createMockApi({ latencyMs: 0, storage: null, requireSession: true })
    const onUnauthorized = vi.fn()
    const api = withUnauthorizedHandler(base, onUnauthorized)
    await expect(api.universities.list()).rejects.toBeInstanceOf(ApiError)
    expect(onUnauthorized).toHaveBeenCalledOnce()
  })

  it('ignore les 401 des routes d’authentification et les autres erreurs', async () => {
    const base = createMockApi({ latencyMs: 0, storage: null })
    const onUnauthorized = vi.fn()
    const api = withUnauthorizedHandler(base, onUnauthorized)
    await expect(api.auth.login({ identifier: 'x', password: 'y' })).rejects.toBeTruthy()
    await expect(api.auth.me()).rejects.toBeTruthy()
    await expect(api.universities.get('inconnu')).rejects.toMatchObject({ status: 404 })
    expect(onUnauthorized).not.toHaveBeenCalled()
  })
})
