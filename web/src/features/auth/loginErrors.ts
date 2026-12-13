import { isApiError } from '@/services/http/ApiError'

export const INVALID_CREDENTIALS_MESSAGE = 'Identifiant ou mot de passe incorrect.'
export const GENERIC_LOGIN_ERROR = 'La connexion n’a pas abouti. Réessayez dans quelques instants.'

/**
 * Message affichable après un échec de connexion. Volontairement générique : il ne révèle ni
 * l'existence d'un identifiant, ni la nature exacte du refus, ni le texte brut du serveur.
 */
export function loginErrorMessage(error: unknown): string {
  if (!isApiError(error)) return GENERIC_LOGIN_ERROR
  if (error.status === 401 || error.status === 403) return INVALID_CREDENTIALS_MESSAGE
  if (error.status === 429) return error.message
  if (error.kind === 'network' || error.kind === 'timeout') return error.message
  return GENERIC_LOGIN_ERROR
}
