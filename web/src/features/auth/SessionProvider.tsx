import { startTransition, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ApiContext } from '@/services/api/apiContext'
import { useApi } from '@/services/api/useApi'
import { withUnauthorizedHandler } from '@/services/api/withUnauthorizedHandler'
import { isApiError } from '@/services/http/ApiError'
import type { LoginCredentials } from '@/types/domain'
import {
  HTTP_AUTH_CONTRACT_VALIDATED,
  SESSION_STORAGE_KEY,
  SessionContext,
  sessionFromUser,
  type ServerLogoutState,
  type Session,
  type SessionStatus,
  type SignOutOutcome,
} from './session'

/** Délai maximal accepté par `setTimeout` (≈ 24,8 jours). */
const MAX_TIMER_MS = 2_147_483_647

type State = Readonly<{ status: SessionStatus; session: Session | null; expired: boolean }>

const ANONYMOUS: State = { status: 'anonymous', session: null, expired: false }

function clearDemoStorage() {
  try {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY)
  } catch {
    // Stockage indisponible : rien à effacer.
  }
}

type SessionProviderProps = Readonly<{
  children: ReactNode
  /** Session initiale imposée, utilisée par les tests (`null` = visiteur anonyme). */
  initialSession?: Session | null
}>

/**
 * Session de l'interface. Elle ne constitue PAS un contrôle d'accès : l'API doit vérifier
 * l'identité et les droits à chaque requête.
 *
 * - Mode mock : comptes de démonstration ; le profil est relu via `auth.me()` au chargement.
 * - Mode http : tant que le contrat d'authentification n'est pas validé
 *   (`HTTP_AUTH_CONTRACT_VALIDATED`), aucune session n'est ouverte, et toute session simulée
 *   (stockée ou imposée) est ignorée et effacée.
 * - Aucun jeton n'est conservé côté navigateur (ni localStorage, ni sessionStorage).
 * - Toute réponse 401 d'une route de données termine la session avec le motif « expirée ».
 */
export function SessionProvider({ children, initialSession }: SessionProviderProps) {
  const api = useApi()
  const demoEnabled = api.mode === 'mock'
  const loginAvailable = demoEnabled || HTTP_AUTH_CONTRACT_VALIDATED

  const [state, setState] = useState<State>(() => {
    if (!loginAvailable) return ANONYMOUS
    if (initialSession !== undefined) {
      return initialSession
        ? { status: 'authenticated', session: initialSession, expired: false }
        : ANONYMOUS
    }
    return { status: 'checking', session: null, expired: false }
  })
  const effective: State = loginAvailable ? state : ANONYMOUS
  const [serverLogout, setServerLogout] = useState<ServerLogoutState>(null)

  // Protection héritée : en mode http, une session simulée stockée est effacée.
  useEffect(() => {
    if (!demoEnabled) clearDemoStorage()
  }, [demoEnabled])

  const expire = useCallback(() => {
    setState((current) =>
      current.session ? { status: 'anonymous', session: null, expired: true } : current,
    )
  }, [])

  // Récupération du profil au chargement (rechargement de page, nouvel onglet).
  const isChecking = effective.status === 'checking'
  useEffect(() => {
    if (!isChecking) return
    const controller = new AbortController()
    api.auth.me({ signal: controller.signal }).then(
      (user) => {
        if (!controller.signal.aborted)
          setState({ status: 'authenticated', session: sessionFromUser(user), expired: false })
      },
      (error: unknown) => {
        if (controller.signal.aborted) return
        // 401 : pas de session. Autre erreur : on ne suppose pas de session (accès refusé).
        const wasExpired = isApiError(error) && error.code === 'SESSION_EXPIRED'
        setState({ status: 'anonymous', session: null, expired: wasExpired })
      },
    )
    return () => controller.abort()
  }, [api, isChecking])

  // Expiration annoncée par le serveur : vérification à l'échéance, sans attendre une action.
  const expiresAt = effective.session?.user.sessionExpiresAt ?? null
  useEffect(() => {
    if (!expiresAt) return
    const delay = Math.min(Math.max(Date.parse(expiresAt) - Date.now(), 0), MAX_TIMER_MS)
    const controller = new AbortController()
    const timer = setTimeout(() => {
      api.auth.me({ signal: controller.signal }).then(
        (user) => {
          if (!controller.signal.aborted)
            setState({ status: 'authenticated', session: sessionFromUser(user), expired: false })
        },
        (error: unknown) => {
          if (!controller.signal.aborted && isApiError(error) && error.status === 401) expire()
        },
      )
    }, delay)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [api, expiresAt, expire])

  const signIn = useCallback(
    async (credentials: LoginCredentials) => {
      if (!loginAvailable) {
        throw new Error('La connexion n’est pas disponible dans ce mode.')
      }
      await api.auth.login(credentials)
      // Le profil fait foi : il est relu après l'ouverture de session.
      const session = sessionFromUser(await api.auth.me())
      setState({ status: 'authenticated', session, expired: false })
      setServerLogout(null)
      return session
    },
    [api, loginAvailable],
  )

  /** Demande la fermeture au serveur. Un 401 signifie que la session n'existe déjà plus. */
  const closeServerSession = useCallback(async (): Promise<boolean> => {
    try {
      await api.auth.logout()
      return true
    } catch (error) {
      return isApiError(error) && error.status === 401
    }
  }, [api])

  const signOut = useCallback(async (): Promise<SignOutOutcome> => {
    // Transition : la navigation de React Router (vers l'accueil) est elle-même une transition.
    // Une mise à jour synchrone re-rendrait l'ancienne route protégée sans session, dont la
    // garde redirigerait vers /connexion au lieu de l'accueil (constaté dans le navigateur).
    // L'interface est fermée dans tous les cas : plus aucune donnée n'est affichée.
    startTransition(() => {
      setState(ANONYMOUS)
      setServerLogout(null)
    })
    if (!loginAvailable) return 'not-applicable'
    // Le serveur n'a pas confirmé : on ne prétend pas que la session est fermée côté serveur
    // (le cookie peut rester valide et la session être restaurée au prochain chargement).
    if (await closeServerSession()) return 'confirmed'
    setServerLogout('failed')
    return 'failed'
  }, [closeServerSession, loginAvailable])

  const retryServerLogout = useCallback(async () => {
    setServerLogout('retrying')
    const confirmed = await closeServerSession()
    setServerLogout(confirmed ? 'confirmed' : 'failed')
    return confirmed
  }, [closeServerSession])

  const dismissServerLogout = useCallback(() => setServerLogout(null), [])

  // Les pages reçoivent l'API enveloppée : un 401 y déclenche l'expiration de session.
  // `expire` est stable (aucune dépendance) : l'API enveloppée n'est recréée que si `api` change.
  const guardedApi = useMemo(() => withUnauthorizedHandler(api, expire), [api, expire])

  const value = useMemo(
    () => ({
      demoEnabled,
      loginAvailable,
      status: effective.status,
      session: effective.session,
      expired: effective.expired,
      signIn,
      signOut,
      serverLogout,
      retryServerLogout,
      dismissServerLogout,
    }),
    [
      demoEnabled,
      loginAvailable,
      effective,
      signIn,
      signOut,
      serverLogout,
      retryServerLogout,
      dismissServerLogout,
    ],
  )

  return (
    <ApiContext value={guardedApi}>
      <SessionContext value={value}>{children}</SessionContext>
    </ApiContext>
  )
}
