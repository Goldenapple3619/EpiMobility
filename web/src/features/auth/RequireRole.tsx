import { Navigate, Outlet, useLocation } from 'react-router'
import { paths } from '@/app/paths'
import { LoadingState } from '@/components/ui'
import { PublicLayout } from '@/layouts/PublicLayout'
import { ForbiddenPage } from '@/pages/ForbiddenPage'
import type { Role } from './session'
import { useSession } from './useSession'

type RequireRoleProps = Readonly<{
  allowed: readonly Role[]
}>

/**
 * Garde d'interface : évite d'afficher un espace à un rôle non prévu. Les écrans protégés ne
 * sont pas montés tant que le rôle n'est pas confirmé, donc aucune requête de données n'est
 * lancée. La sécurité réelle reste assurée par l'API (contrôle serveur à chaque requête).
 */
export function RequireRole({ allowed }: RequireRoleProps) {
  const { status, session } = useSession()
  const location = useLocation()

  if (status === 'checking') {
    return (
      <PublicLayout documentTitle="Vérification de la session">
        <section className="section page-section" aria-labelledby="session-check-title">
          <div className="container page-section__narrow">
            <h1 id="session-check-title" className="visually-hidden">
              Vérification de la session
            </h1>
            <LoadingState label="Vérification de votre session…" />
          </div>
        </section>
      </PublicLayout>
    )
  }

  if (!session) {
    // La recherche (filtres du catalogue…) est conservée pour le retour après connexion.
    return (
      <Navigate
        to={paths.login}
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  if (!allowed.includes(session.role)) {
    return (
      <PublicLayout documentTitle="Accès interdit">
        <ForbiddenPage />
      </PublicLayout>
    )
  }

  return <Outlet />
}
