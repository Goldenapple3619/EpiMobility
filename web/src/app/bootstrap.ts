import { createApi } from '@/services/api/createApi'
import type { EpiMobilityApi } from '@/services/api/types'
import { readApiConfig } from '@/services/config'

export type BootstrapResult =
  Readonly<{ ok: true; api: EpiMobilityApi }> | Readonly<{ ok: false; message: string }>

/** Lit la configuration et crée l'API ; une configuration invalide ne démarre jamais en silence. */
export async function bootstrap(): Promise<BootstrapResult> {
  try {
    // En mode mock, les routes de données exigent une session simulée valide (401 sinon),
    // comme l'API attendue : l'expiration de session est ainsi testable dans le navigateur.
    return {
      ok: true,
      api: await createApi(readApiConfig(), { mock: { requireSession: true } }),
    }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) }
  }
}
