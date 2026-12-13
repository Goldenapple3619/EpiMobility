import { mockAccounts } from '@/mocks/data/accounts'
import {
  MOCK_CURRENT_STUDENT_ID,
  mockAssignment,
  mockRulesets,
  mockSimulations,
  mockStudents,
  mockWishes,
} from '@/mocks/data/fixtures'
import { mockUniversities } from '@/mocks/data/universities'
import {
  CEFR_LEVELS,
  type AuthUser,
  type Continent,
  type Page,
  type PageParams,
  type UniversityFilterOptions,
  type Wish,
} from '@/types/domain'
import { ApiError, errorMessages, messageForStatus } from '../http/ApiError'
import { DEMO_SESSION_STORAGE_KEY } from './sessionStorageKey'
import type { CallOptions, EpiMobilityApi } from './types'

export type MockApiOptions = Readonly<{
  /** Latence simulée en ms pour rendre visibles les états de chargement (0 en test). */
  latencyMs?: number
  /**
   * Stockage imitant le cookie de session et les données serveur persistantes.
   * Par défaut `sessionStorage` (conservé au rafraîchissement, effacé à la fermeture de l'onglet).
   */
  storage?: Storage | null
  /** Durée de la session simulée (30 min par défaut). */
  sessionTtlMs?: number
  /**
   * Les routes de données exigent une session valide (401 sinon), comme l'API attendue.
   * Activé au démarrage réel (`bootstrap.ts`) ; désactivé par défaut pour les tests unitaires.
   */
  requireSession?: boolean
  /** Horloge injectable (tests d'expiration). */
  now?: () => number
  /** Éligibilité simulée de l'étudiant (WEB-12) ; `true` par défaut. */
  eligible?: boolean
  /** Date limite simulée de la campagne de vœux (ISO 8601). */
  wishesDeadline?: string | null
}>

const MAX_WISHES = 5
const DEFAULT_WISHES_DEADLINE = '2027-01-31T22:59:00Z'
/** Clé des vœux persistés du mode mock (données de démonstration, aucun secret). */
const MOCK_WISHES_STORAGE_KEY = 'epimobility.mock-wishes'

type StoredWishes = Readonly<{ wishes: readonly Wish[]; submittedAt: string | null }>

function wishError(status: number, code: string, message: string) {
  return new ApiError({
    kind: 'http',
    status,
    code,
    message: messageForStatus(status),
    fieldErrors: [{ field: 'wishes', message }],
  })
}

const DEFAULT_SESSION_TTL_MS = 30 * 60 * 1000

type StoredSession = Readonly<{ userId: string; expiresAt: number }>

function defaultStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage
  } catch {
    return null
  }
}

function unauthorized(code: 'UNAUTHENTICATED' | 'SESSION_EXPIRED' | 'INVALID_CREDENTIALS') {
  return new ApiError({ kind: 'http', status: 401, code, message: messageForStatus(401) })
}

const DEFAULT_PAGE_SIZE = 20

function abortedError() {
  return new ApiError({ kind: 'aborted', message: errorMessages.aborted })
}

/** Simule un aller-retour réseau annulable. */
function respond<T>(value: () => T, latencyMs: number, { signal }: CallOptions = {}): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortedError())
      return
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      try {
        resolve(structuredClone(value()))
      } catch (error) {
        reject(error)
      }
    }, latencyMs)
    function onAbort() {
      clearTimeout(timer)
      reject(abortedError())
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

function paginate<T>(
  items: readonly T[],
  { page = 1, pageSize = DEFAULT_PAGE_SIZE }: PageParams,
): Page<T> {
  const safeSize = Math.max(1, Math.min(pageSize, 100))
  const totalPages = Math.max(1, Math.ceil(items.length / safeSize))
  const safePage = Math.max(1, page)
  const start = (safePage - 1) * safeSize
  return {
    items: items.slice(start, start + safeSize),
    page: safePage,
    pageSize: safeSize,
    totalItems: items.length,
    totalPages,
  }
}

function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('fr')
}

function notFound(): never {
  throw new ApiError({
    kind: 'http',
    status: 404,
    code: 'NOT_FOUND',
    message: messageForStatus(404),
  })
}

/**
 * Implémentation locale du contrat d'API, sans aucun appel réseau. Activée uniquement par
 * `VITE_API_MODE=mock`. Les vœux modifiés sont conservés en mémoire jusqu'au rechargement.
 */
export function createMockApi({
  latencyMs = 400,
  storage = defaultStorage(),
  sessionTtlMs = DEFAULT_SESSION_TTL_MS,
  requireSession = false,
  now = Date.now,
  eligible = true,
  wishesDeadline = DEFAULT_WISHES_DEADLINE,
}: MockApiOptions = {}): EpiMobilityApi {
  const currentTime = now
  let memoryWishes: StoredWishes = { wishes: mockWishes, submittedAt: null }

  /** Vœux persistés dans le stockage : conservés après un rafraîchissement de la page. */
  function readWishes(): StoredWishes {
    try {
      const raw = storage?.getItem(MOCK_WISHES_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as StoredWishes
        if (Array.isArray(parsed.wishes)) return parsed
      }
    } catch {
      // Valeur illisible : repli sur la mémoire.
    }
    return memoryWishes
  }

  function writeWishes(value: StoredWishes) {
    memoryWishes = value
    try {
      storage?.setItem(MOCK_WISHES_STORAGE_KEY, JSON.stringify(value))
    } catch {
      // Stockage indisponible : les vœux restent en mémoire jusqu'au rechargement.
    }
  }

  function deadlinePassed() {
    return wishesDeadline !== null && Date.parse(wishesDeadline) <= currentTime()
  }

  function campaignStatus() {
    return {
      maxWishes: MAX_WISHES,
      requiredWishes: MAX_WISHES,
      deadline: wishesDeadline,
      eligible,
      ineligibilityReason: eligible
        ? null
        : 'Dossier de démonstration incomplet : relevé de notes manquant (motif fictif).',
      submittedAt: readWishes().submittedAt,
    }
  }

  function assertCanEdit() {
    if (!eligible) {
      throw wishError(403, 'NOT_ELIGIBLE', 'Vous n’êtes pas éligible à cette campagne.')
    }
    if (deadlinePassed()) {
      throw wishError(409, 'DEADLINE_PASSED', 'La date limite de la campagne est dépassée.')
    }
  }
  // Repli en mémoire si le stockage est indisponible (navigation privée stricte).
  let memorySession: string | null = null

  function readRaw(): string | null {
    try {
      return storage ? storage.getItem(DEMO_SESSION_STORAGE_KEY) : memorySession
    } catch {
      return memorySession
    }
  }

  function writeRaw(value: string | null) {
    memorySession = value
    try {
      if (!storage) return
      if (value === null) storage.removeItem(DEMO_SESSION_STORAGE_KEY)
      else storage.setItem(DEMO_SESSION_STORAGE_KEY, value)
    } catch {
      // Stockage plein ou refusé : la session reste en mémoire.
    }
  }

  function readSession(): StoredSession | null {
    const raw = readRaw()
    if (!raw) return null
    try {
      const parsed: unknown = JSON.parse(raw)
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        'userId' in parsed &&
        'expiresAt' in parsed &&
        typeof parsed.userId === 'string' &&
        typeof parsed.expiresAt === 'number'
      ) {
        return { userId: parsed.userId, expiresAt: parsed.expiresAt }
      }
    } catch {
      // Valeur illisible (ancien format) : traitée comme une absence de session.
    }
    writeRaw(null)
    return null
  }

  function toAuthUser(session: StoredSession): AuthUser {
    const account = mockAccounts.find((candidate) => candidate.user.id === session.userId)
    if (!account) throw unauthorized('UNAUTHENTICATED')
    return { ...account.user, sessionExpiresAt: new Date(session.expiresAt).toISOString() }
  }

  /** Session courante valide, ou erreur 401 (absente, inconnue ou expirée). */
  function currentUser(): AuthUser {
    const session = readSession()
    if (!session) throw unauthorized('UNAUTHENTICATED')
    if (session.expiresAt <= now()) {
      writeRaw(null)
      throw unauthorized('SESSION_EXPIRED')
    }
    return toAuthUser(session)
  }

  /** Route de données : exige une session valide lorsque `requireSession` est actif. */
  function guarded<T>(value: () => T): () => T {
    return () => {
      if (requireSession) currentUser()
      return value()
    }
  }

  function respondGuarded<T>(value: () => T, latency: number, options?: CallOptions) {
    return respond(guarded(value), latency, options)
  }

  return {
    mode: 'mock',
    demo: {
      accounts: mockAccounts.map(({ label, identifier, password }) => ({
        label,
        identifier,
        password,
      })),
    },
    auth: {
      login: (credentials, options) =>
        respond(
          () => {
            const identifier = credentials.identifier.trim().toLocaleLowerCase('fr')
            const account = mockAccounts.find(
              (candidate) =>
                candidate.identifier === identifier && candidate.password === credentials.password,
            )
            // Même réponse pour un identifiant inconnu et un mot de passe faux.
            if (!account) throw unauthorized('INVALID_CREDENTIALS')
            const session: StoredSession = {
              userId: account.user.id,
              expiresAt: now() + sessionTtlMs,
            }
            writeRaw(JSON.stringify(session))
            return toAuthUser(session)
          },
          latencyMs,
          options,
        ),
      me: (options) => respond(currentUser, latencyMs, options),
      logout: (options) =>
        respond(
          () => {
            writeRaw(null)
          },
          latencyMs,
          options,
        ),
    },
    universities: {
      list: (filters = {}, options) =>
        respondGuarded(
          () => {
            const search = filters.search ? normalize(filters.search.trim()) : ''
            const maxLevel = filters.englishLevelMax
              ? CEFR_LEVELS.indexOf(filters.englishLevelMax)
              : null
            // Filtres combinés (ET logique). Une donnée absente ne satisfait jamais un filtre actif.
            const filtered = mockUniversities.filter(
              (university) =>
                (!search || normalize(`${university.name} ${university.city}`).includes(search)) &&
                (!filters.countryCode || university.countryCode === filters.countryCode) &&
                (!filters.continent || university.continent === filters.continent) &&
                (!filters.language || university.teachingLanguages.includes(filters.language)) &&
                (!filters.costOfLiving || university.costOfLiving === filters.costOfLiving) &&
                (maxLevel === null ||
                  (university.englishLevel !== null &&
                    CEFR_LEVELS.indexOf(university.englishLevel) <= maxLevel)),
            )
            return paginate(filtered, filters)
          },
          latencyMs,
          options,
        ),
      get: (id, options) =>
        respondGuarded(
          () => mockUniversities.find((university) => university.id === id) ?? notFound(),
          latencyMs,
          options,
        ),
      filterOptions: (options) =>
        respondGuarded(
          () => {
            const countries = new Map<string, UniversityFilterOptions['countries'][number]>()
            const continents = new Set<Continent>()
            const languages = new Set<string>()
            for (const university of mockUniversities) {
              countries.set(university.countryCode, {
                code: university.countryCode,
                name: university.countryName,
                continent: university.continent,
              })
              if (university.continent) continents.add(university.continent)
              for (const language of university.teachingLanguages) languages.add(language)
            }
            return {
              continents: [...continents].sort(),
              countries: [...countries.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr')),
              languages: [...languages].sort(),
            }
          },
          latencyMs,
          options,
        ),
    },
    students: {
      list: (params = {}, options) =>
        respondGuarded(
          () => {
            const search = params.search ? normalize(params.search.trim()) : ''
            const filtered = mockStudents.filter(
              (student) =>
                !search ||
                normalize(
                  `${student.firstName} ${student.lastName} ${student.studentNumber}`,
                ).includes(search),
            )
            return paginate(filtered, params)
          },
          latencyMs,
          options,
        ),
    },
    wishes: {
      listMine: (options) => respondGuarded(() => readWishes().wishes, latencyMs, options),
      replaceMine: (input, options) =>
        respondGuarded(
          () => {
            assertCanEdit()
            if (input.length > MAX_WISHES) {
              throw wishError(422, 'TOO_MANY_WISHES', `${MAX_WISHES} vœux maximum.`)
            }
            const ids = input.map((wish) => wish.universityId)
            if (new Set(ids).size !== ids.length) {
              throw wishError(422, 'DUPLICATE_WISH', 'Une destination ne peut figurer qu’une fois.')
            }
            if (ids.some((id) => !mockUniversities.some((university) => university.id === id))) {
              throw wishError(422, 'UNKNOWN_UNIVERSITY', 'Destination inconnue.')
            }
            const ranks = [...input].map((wish) => wish.rank).sort((a, b) => a - b)
            if (ranks.some((rank, index) => rank !== index + 1)) {
              throw wishError(422, 'INVALID_RANKS', 'Les rangs doivent aller de 1 à n sans trou.')
            }
            const now = new Date(currentTime()).toISOString()
            const next: readonly Wish[] = [...input]
              .sort((a, b) => a.rank - b.rank)
              .map((wish, index) => ({
                id: `wish-demo-${index + 1}`,
                studentId: MOCK_CURRENT_STUDENT_ID,
                universityId: wish.universityId,
                rank: wish.rank,
                createdAt: now,
                updatedAt: now,
              }))
            // Toute modification ramène à l'état de brouillon (validation à refaire).
            writeWishes({ wishes: next, submittedAt: null })
            return next
          },
          latencyMs,
          options,
        ),
      getStatus: (options) => respondGuarded(campaignStatus, latencyMs, options),
      submitMine: (options) =>
        respondGuarded(
          () => {
            assertCanEdit()
            const stored = readWishes()
            if (stored.wishes.length !== MAX_WISHES) {
              throw wishError(
                422,
                'WISHES_INCOMPLETE',
                `Exactement ${MAX_WISHES} vœux sont exigés pour la validation.`,
              )
            }
            writeWishes({ ...stored, submittedAt: new Date(currentTime()).toISOString() })
            return campaignStatus()
          },
          latencyMs,
          options,
        ),
    },
    assignments: {
      getMine: (options) => respondGuarded(() => mockAssignment, latencyMs, options),
    },
    rulesets: {
      list: (options) => respondGuarded(() => mockRulesets, latencyMs, options),
    },
    simulations: {
      list: (params = {}, options) =>
        respondGuarded(() => paginate(mockSimulations, params), latencyMs, options),
      get: (id, options) =>
        respondGuarded(
          () => mockSimulations.find((simulation) => simulation.id === id) ?? notFound(),
          latencyMs,
          options,
        ),
    },
  }
}
