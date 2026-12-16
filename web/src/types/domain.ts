/**
 * Types métier PROVISOIRES partagés avec l'API. Ils n'engagent pas le pôle Backend :
 * chaque point marqué « À valider » est listé dans `web/API_CONTRACTS.md`.
 */

/** À valider : identifiants texte (UUID) ou numériques. */
export type Id = string

/** Date-heure ISO 8601 en UTC, ex. `2026-11-27T10:00:00Z`. */
export type IsoDateTime = string

/** Code pays ISO 3166-1 alpha-2, ex. `CA`. */
export type CountryCode = string

export type University = Readonly<{
  id: Id
  name: string
  city: string
  countryCode: CountryCode
  countryName: string
  /** Langues d'enseignement (codes ISO 639-1). */
  teachingLanguages: readonly string[]
  /** Nombre de places offertes pour la campagne en cours. */
  seats: number
  description: string
  /** `true` pour un établissement inventé : aucune information ne doit être présentée comme réelle. */
  isFictional: boolean
  /** Source obligatoire pour toute donnée réelle ; `null` pour un établissement fictif. */
  sourceUrl: string | null
  // --- Champs ajoutés par WEB-09/WEB-10 (À valider) : `null` ou liste vide = non renseigné. ---
  continent: Continent | null
  /** Niveau d'anglais minimal exigé (CECRL), `null` si non renseigné. */
  englishLevel: CefrLevel | null
  costOfLiving: CostOfLivingLevel | null
  /** Budget mensuel indicatif en euros (logement compris), `null` si non renseigné. */
  monthlyBudgetEur: Readonly<{ min: number; max: number }> | null
  /** Coordonnées WGS 84 ; peuvent être absentes ou invalides côté données. */
  coordinates: Coordinates | null
  disciplines: readonly string[]
  /** Conditions d'accès lisibles (prérequis, niveau d'études…). */
  admissionRequirements: string | null
  /** Durées de séjour proposées. */
  durations: readonly StayDuration[]
  /** Frais de scolarité pour l'étudiant en échange, texte libre (ex. « Exonération »). */
  tuitionFees: string | null
  /** Image illustrative ; affichée seulement si licence, auteur, source et alternative sont fournis. */
  image: UniversityImage | null
  /** Sources consultables des informations réelles ; vide pour un établissement fictif. */
  sources: readonly InformationSource[]
}>

export type Continent = 'africa' | 'asia' | 'europe' | 'north-america' | 'south-america' | 'oceania'

/** Niveaux du Cadre européen commun de référence pour les langues, par ordre croissant. */
export const CEFR_LEVELS = ['A2', 'B1', 'B2', 'C1', 'C2'] as const
export type CefrLevel = (typeof CEFR_LEVELS)[number]

export type CostOfLivingLevel = 'low' | 'moderate' | 'high'

export type StayDuration = 'semester' | 'year'

export type Coordinates = Readonly<{ latitude: number; longitude: number }>

export type UniversityImage = Readonly<{
  src: string
  alt: string
  author: string
  license: string
  licenseUrl: string | null
  sourceUrl: string
}>

export type InformationSource = Readonly<{
  label: string
  url: string
  /** Date de consultation ISO 8601 (jour). */
  consultedOn: string | null
}>

/** Options de filtre du catalogue, calculées par l'API (À valider : `GET /universities/filters`). */
export type UniversityFilterOptions = Readonly<{
  continents: readonly Continent[]
  countries: readonly Readonly<{ code: CountryCode; name: string; continent: Continent | null }>[]
  /** Codes ISO 639-1 présents dans le catalogue. */
  languages: readonly string[]
}>

export type Student = Readonly<{
  id: Id
  studentNumber: string
  firstName: string
  lastName: string
  email: string
  program: string
  /** Année d'études (ex. 3 pour la 3ᵉ année). */
  year: number
}>

export type Wish = Readonly<{
  id: Id
  studentId: Id
  universityId: Id
  /** Rang de préférence, 1 = premier choix. Maximum fixé par la règle active. */
  rank: number
  createdAt: IsoDateTime
  updatedAt: IsoDateTime
}>

export type AssignmentStatus = 'provisional' | 'published' | 'unassigned'

export type Assignment = Readonly<{
  id: Id
  studentId: Id
  simulationId: Id
  /** `null` si l'étudiant n'a obtenu aucune destination. */
  universityId: Id | null
  /** Rang du vœu satisfait, `null` si non affecté. */
  wishRank: number | null
  status: AssignmentStatus
  /** Explication lisible du résultat. */
  explanation: string
}>

export type RulesetCriterion = Readonly<{
  key: string
  label: string
  /** Pondération relative, entre 0 et 1. */
  weight: number
}>

export type Ruleset = Readonly<{
  id: Id
  name: string
  version: number
  maxWishes: number
  criteria: readonly RulesetCriterion[]
  isActive: boolean
  updatedAt: IsoDateTime
}>

export type SimulationStatus = 'pending' | 'running' | 'completed' | 'failed'

export type SimulationSummary = Readonly<{
  assignedCount: number
  unassignedCount: number
  /** Part des étudiants ayant obtenu leur premier vœu, entre 0 et 1. */
  firstChoiceRate: number
}>

export type Simulation = Readonly<{
  id: Id
  rulesetId: Id
  status: SimulationStatus
  createdAt: IsoDateTime
  completedAt: IsoDateTime | null
  summary: SimulationSummary | null
}>

/** Enveloppe de liste paginée (À valider : pagination par page ou par curseur). */
export type Page<T> = Readonly<{
  items: readonly T[]
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
}>

export type PageParams = Readonly<{
  page?: number
  pageSize?: number
}>

/** Rôles applicatifs provisoires (À valider : liste définitive avec le pôle Backend). */
export type Role = 'student' | 'admin'

/**
 * Profil de l'utilisateur connecté, renvoyé par `GET /auth/me` (À valider).
 * Aucun jeton n'y figure : la session est portée par un cookie `HttpOnly` côté serveur.
 */
export type AuthUser = Readonly<{
  id: Id
  role: Role
  displayName: string
  /** Fin de validité de la session, si le serveur la communique ; `null` sinon. */
  sessionExpiresAt: IsoDateTime | null
}>

/** Identifiants saisis dans le formulaire ; transmis une seule fois, jamais conservés. */
export type LoginCredentials = Readonly<{
  identifier: string
  password: string
}>

/**
 * État de la campagne de vœux de l'étudiant connecté (WEB-12, À valider :
 * `GET /me/wishes/status`). Le serveur reste l'autorité sur l'éligibilité et la date limite.
 */
export type WishCampaignStatus = Readonly<{
  /** Nombre maximal de vœux dans un brouillon. */
  maxWishes: number
  /** Nombre exact de vœux exigé pour la validation finale. */
  requiredWishes: number
  /** Date limite de validation, `null` si non communiquée. */
  deadline: IsoDateTime | null
  eligible: boolean
  /** Motif lisible d'inéligibilité, `null` si éligible. */
  ineligibilityReason: string | null
  /** Date de la dernière validation finale ; `null` = brouillon non validé. */
  submittedAt: IsoDateTime | null
}>
