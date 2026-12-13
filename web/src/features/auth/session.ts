import { createContext } from 'react'
import { DEMO_SESSION_STORAGE_KEY } from '@/services/api/sessionStorageKey'
import type { AuthUser, LoginCredentials, Role } from '@/types/domain'

export type { Role } from '@/types/domain'

/**
 * Le contrat d'authentification HTTP (cookie ou jeton, CSRF, routes) n'est PAS validé par le
 * pôle Backend. Tant que cette constante vaut `false`, le mode http n'ouvre aucune session :
 * l'adaptateur `httpApi.auth` est prêt mais n'est jamais appelé par l'interface.
 * Passer à `true` uniquement après validation écrite du contrat (voir API_CONTRACTS.md §6).
 */
export const HTTP_AUTH_CONTRACT_VALIDATED = false

/** Session côté interface : uniquement le profil, jamais de jeton ni de mot de passe. */
export type Session = Readonly<{
  user: AuthUser
  role: Role
  displayName: string
}>

/** Alias conservé pour les tests et écrans existants. */
export type DemoSession = Session

/**
 * - `checking` : récupération du profil en cours (rechargement de page) ;
 * - `authenticated` / `anonymous` : état établi.
 */
export type SessionStatus = 'checking' | 'authenticated' | 'anonymous'

export type SessionContextValue = Readonly<{
  /**
   * Connexion simulée par des comptes de démonstration : uniquement en mode mock. En mode
   * `http`, aucun accès simulé n'est possible.
   */
  demoEnabled: boolean
  /** Le formulaire de connexion peut être utilisé (mock, ou http une fois le contrat validé). */
  loginAvailable: boolean
  status: SessionStatus
  session: Session | null
  /** Vrai si la dernière session s'est terminée par une expiration (401), et non une déconnexion. */
  expired: boolean
  /** Ouvre une session puis récupère le profil. Rejette une `ApiError` en cas d'échec. */
  signIn: (credentials: LoginCredentials) => Promise<Session>
  /**
   * Ferme la session dans l'interface, puis demande sa fermeture au serveur. Le résultat indique
   * honnêtement si le serveur l'a confirmée : en cas d'échec, `serverLogout` vaut `'failed'`.
   */
  signOut: () => Promise<SignOutOutcome>
  /**
   * État de la dernière fermeture côté serveur : `null` (aucune en cours ou à signaler),
   * `'failed'` (non confirmée : la session peut rester active sur le serveur),
   * `'retrying'`, ou `'confirmed'` (confirmée après une nouvelle tentative).
   */
  serverLogout: ServerLogoutState
  /** Nouvelle tentative de fermeture côté serveur après un échec. */
  retryServerLogout: () => Promise<boolean>
  /** Masque le message de confirmation après une nouvelle tentative réussie. */
  dismissServerLogout: () => void
}>

/** `not-applicable` : aucune session serveur à fermer (mode http sans authentification). */
export type SignOutOutcome = 'confirmed' | 'failed' | 'not-applicable'

export type ServerLogoutState = 'failed' | 'retrying' | 'confirmed' | null

export const roleLabels: Readonly<Record<Role, string>> = {
  student: 'Étudiant',
  admin: 'Administration',
}

export const SESSION_STORAGE_KEY = DEMO_SESSION_STORAGE_KEY

export function isRole(value: unknown): value is Role {
  return value === 'student' || value === 'admin'
}

export function sessionFromUser(user: AuthUser): Session {
  return { user, role: user.role, displayName: user.displayName }
}

/** Session de démonstration imposée (tests) : profil fictif sans date d'expiration. */
export function createDemoSession(role: Role): Session {
  return sessionFromUser({
    id: role === 'student' ? 'session-test-student' : 'session-test-admin',
    role,
    displayName: role === 'student' ? 'Étudiant de démonstration' : 'Gestionnaire de démonstration',
    sessionExpiresAt: null,
  })
}

export const SessionContext = createContext<SessionContextValue | null>(null)
