import type {
  Assignment,
  AuthUser,
  Page,
  Ruleset,
  Simulation,
  Student,
  University,
  UniversityFilterOptions,
  Wish,
  WishCampaignStatus,
} from '@/types/domain'
import type { HttpClient } from '../http/httpClient'
import type { EpiMobilityApi } from './types'

/**
 * Routes PROVISOIRES, documentées dans `web/API_CONTRACTS.md` et à valider avec le Backend.
 * Elles sont relatives à `VITE_API_BASE_URL` (par défaut `/api`).
 */
export const endpoints = {
  authLogin: '/auth/login',
  authMe: '/auth/me',
  authLogout: '/auth/logout',
  universities: '/universities',
  universityFilters: '/universities/filters',
  university: (id: string) => `/universities/${encodeURIComponent(id)}`,
  students: '/students',
  myWishes: '/me/wishes',
  myWishesStatus: '/me/wishes/status',
  myWishesSubmit: '/me/wishes/submit',
  myAssignment: '/me/assignment',
  rulesets: '/rulesets',
  simulations: '/simulations',
  simulation: (id: string) => `/simulations/${encodeURIComponent(id)}`,
} as const

export function createHttpApi(client: HttpClient): EpiMobilityApi {
  return {
    mode: 'http',
    // PRÉPARATION uniquement : le mécanisme d'authentification n'est pas validé par le Backend.
    // Tant que `HTTP_AUTH_CONTRACT_VALIDATED` vaut `false` (features/auth/session.ts),
    // l'interface n'appelle pas ces routes en mode http. Aucun jeton n'est lu ni stocké :
    // la session repose sur un cookie HttpOnly même origine (`credentials: 'same-origin'`).
    auth: {
      login: (credentials, { signal } = {}) =>
        client.post<AuthUser>(endpoints.authLogin, credentials, { signal }),
      me: ({ signal } = {}) => client.get<AuthUser>(endpoints.authMe, { signal }),
      logout: async ({ signal } = {}) => {
        await client.post<unknown>(endpoints.authLogout, undefined, { signal })
      },
    },
    universities: {
      list: (filters = {}, { signal } = {}) =>
        client.get<Page<University>>(endpoints.universities, { query: filters, signal }),
      get: (id, { signal } = {}) => client.get<University>(endpoints.university(id), { signal }),
      filterOptions: ({ signal } = {}) =>
        client.get<UniversityFilterOptions>(endpoints.universityFilters, { signal }),
    },
    students: {
      list: (params = {}, { signal } = {}) =>
        client.get<Page<Student>>(endpoints.students, { query: params, signal }),
    },
    wishes: {
      listMine: ({ signal } = {}) => client.get<readonly Wish[]>(endpoints.myWishes, { signal }),
      replaceMine: (wishes, { signal } = {}) =>
        client.put<readonly Wish[]>(endpoints.myWishes, { wishes }, { signal }),
      getStatus: ({ signal } = {}) =>
        client.get<WishCampaignStatus>(endpoints.myWishesStatus, { signal }),
      submitMine: ({ signal } = {}) =>
        client.post<WishCampaignStatus>(endpoints.myWishesSubmit, undefined, { signal }),
    },
    assignments: {
      getMine: async ({ signal } = {}) => {
        // À valider : 404 ou 200 + null lorsqu'aucune affectation n'est publiée.
        const assignment = await client.get<Assignment | null>(endpoints.myAssignment, { signal })
        return assignment ?? null
      },
    },
    rulesets: {
      list: ({ signal } = {}) => client.get<readonly Ruleset[]>(endpoints.rulesets, { signal }),
    },
    simulations: {
      list: (params = {}, { signal } = {}) =>
        client.get<Page<Simulation>>(endpoints.simulations, { query: params, signal }),
      get: (id, { signal } = {}) => client.get<Simulation>(endpoints.simulation(id), { signal }),
    },
  }
}
