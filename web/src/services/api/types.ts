import type {
  Assignment,
  AuthUser,
  CefrLevel,
  Continent,
  CostOfLivingLevel,
  Id,
  LoginCredentials,
  Page,
  PageParams,
  Ruleset,
  Simulation,
  Student,
  University,
  UniversityFilterOptions,
  Wish,
  WishCampaignStatus,
} from '@/types/domain'
import type { ApiMode } from '../config'

export type CallOptions = Readonly<{ signal?: AbortSignal }>

export type UniversityFilters = PageParams &
  Readonly<{
    /** Recherche plein texte sur le nom et la ville. */
    search?: string
    countryCode?: string
    continent?: Continent
    /** Langue d'enseignement proposée (ISO 639-1). */
    language?: string
    /** Niveau d'anglais exigé au plus égal à ce niveau (destinations accessibles). */
    englishLevelMax?: CefrLevel
    costOfLiving?: CostOfLivingLevel
  }>

export type WishInput = Readonly<{ universityId: Id; rank: number }>

/**
 * Compte de démonstration affiché sur la page de connexion. Fourni UNIQUEMENT par le mode
 * mock (absent du bundle de production) : ce ne sont pas de vrais identifiants.
 */
export type DemoAccount = Readonly<{
  label: string
  identifier: string
  password: string
}>

/**
 * Contrat d'accès aux données utilisé par les pages. Il est implémenté deux fois :
 * `httpApi` (API réelle) et `mockApi` (données fictives locales). Les pages ne savent pas
 * laquelle est utilisée : changer `VITE_API_MODE` suffit.
 */
export type EpiMobilityApi = Readonly<{
  mode: ApiMode
  /** Présent uniquement en mode mock : comptes de démonstration à afficher. */
  demo?: Readonly<{ accounts: readonly DemoAccount[] }>
  auth: Readonly<{
    /**
     * Ouvre une session. Le serveur pose un cookie `HttpOnly` : aucun jeton n'est renvoyé ni
     * stocké par le navigateur. 401 = identifiants refusés (message générique).
     */
    login: (credentials: LoginCredentials, options?: CallOptions) => Promise<AuthUser>
    /** Profil de la session courante ; 401 si aucune session ou session expirée. */
    me: (options?: CallOptions) => Promise<AuthUser>
    /** Ferme la session côté serveur. */
    logout: (options?: CallOptions) => Promise<void>
  }>
  universities: Readonly<{
    list: (filters?: UniversityFilters, options?: CallOptions) => Promise<Page<University>>
    get: (id: Id, options?: CallOptions) => Promise<University>
    /** Valeurs proposées dans les filtres (continents, pays, langues présents). */
    filterOptions: (options?: CallOptions) => Promise<UniversityFilterOptions>
  }>
  students: Readonly<{
    list: (
      params?: PageParams & { search?: string },
      options?: CallOptions,
    ) => Promise<Page<Student>>
  }>
  wishes: Readonly<{
    /** Vœux de l'étudiant connecté. */
    listMine: (options?: CallOptions) => Promise<readonly Wish[]>
    /**
     * Remplace l'ensemble des vœux de l'étudiant connecté (opération atomique, brouillon :
     * 0 à `maxWishes` vœux). Toute modification annule une validation précédente.
     * 422 : `TOO_MANY_WISHES`, `DUPLICATE_WISH`, `UNKNOWN_UNIVERSITY` ; 403 : `NOT_ELIGIBLE` ;
     * 409 : `DEADLINE_PASSED`.
     */
    replaceMine: (wishes: readonly WishInput[], options?: CallOptions) => Promise<readonly Wish[]>
    /** Éligibilité, limites et état de validation (À valider : `GET /me/wishes/status`). */
    getStatus: (options?: CallOptions) => Promise<WishCampaignStatus>
    /**
     * Validation finale des vœux enregistrés (À valider : `POST /me/wishes/submit`).
     * 422 `WISHES_INCOMPLETE` si le nombre de vœux diffère de `requiredWishes`.
     */
    submitMine: (options?: CallOptions) => Promise<WishCampaignStatus>
  }>
  assignments: Readonly<{
    /** Affectation publiée de l'étudiant connecté, `null` si aucune. */
    getMine: (options?: CallOptions) => Promise<Assignment | null>
  }>
  rulesets: Readonly<{
    list: (options?: CallOptions) => Promise<readonly Ruleset[]>
  }>
  simulations: Readonly<{
    list: (params?: PageParams, options?: CallOptions) => Promise<Page<Simulation>>
    get: (id: Id, options?: CallOptions) => Promise<Simulation>
  }>
}>
