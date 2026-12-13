import { isApiError } from '../http/ApiError'
import type { EpiMobilityApi } from './types'

type AsyncFn = (...args: never[]) => Promise<unknown>

/**
 * Enveloppe l'API : toute réponse 401 d'une route de données signale une session expirée
 * (`onUnauthorized`), puis l'erreur est propagée normalement à l'écran appelant.
 * Les routes `auth` sont exclues : un 401 y signifie « identifiants refusés » ou « pas de session »,
 * ce que le fournisseur de session traite lui-même.
 */
export function withUnauthorizedHandler(
  api: EpiMobilityApi,
  onUnauthorized: () => void,
): EpiMobilityApi {
  function guard<F extends AsyncFn>(fn: F): F {
    const wrapped = (...args: Parameters<F>) =>
      fn(...args).catch((error: unknown) => {
        if (isApiError(error) && error.status === 401) onUnauthorized()
        throw error
      })
    return wrapped as F
  }

  function guardSection<S extends Readonly<Record<string, AsyncFn>>>(section: S): S {
    return Object.fromEntries(
      Object.entries(section).map(([name, fn]) => [name, guard(fn)]),
    ) as unknown as S
  }

  return {
    ...api,
    universities: guardSection(api.universities),
    students: guardSection(api.students),
    wishes: guardSection(api.wishes),
    assignments: guardSection(api.assignments),
    rulesets: guardSection(api.rulesets),
    simulations: guardSection(api.simulations),
  }
}
