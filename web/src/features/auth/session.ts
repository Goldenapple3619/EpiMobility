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
  /** Ferme la session localement puis côté serveur (une erreur serveur n'empêche pas la fermeture). */
  signOut: () => Promise<void>
}>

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
