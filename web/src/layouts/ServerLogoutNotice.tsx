import { useEffect, useRef } from 'react'
import { Alert, Button } from '@/components/ui'
import { useSession } from '@/features/auth/useSession'

/**
 * Signale une déconnexion que le serveur n'a pas confirmée (panne réseau, erreur 5xx…).
 * L'interface est fermée, mais la session peut rester active côté serveur : on ne présente
 * jamais cette situation comme une déconnexion réussie, et on propose de réessayer.
 */
export function ServerLogoutNotice() {
  const { serverLogout, retryServerLogout, dismissServerLogout } = useSession()
  const confirmedRef = useRef<HTMLDivElement>(null)

  // « Réessayer » disparaît une fois la déconnexion confirmée : le focus passe au message
  // qui le remplace (jamais sur <body>).
  useEffect(() => {
    if (serverLogout !== 'confirmed') return
    const active = document.activeElement
    if (!active || active === document.body || !active.isConnected) confirmedRef.current?.focus()
  }, [serverLogout])

  if (serverLogout === null) return null

  if (serverLogout === 'confirmed') {
    return (
      <div ref={confirmedRef} tabIndex={-1} className="container server-logout">
        <Alert tone="success" title="Déconnexion confirmée" live onDismiss={dismissServerLogout}>
          Le serveur a bien fermé votre session.
        </Alert>
      </div>
    )
  }

  return (
    <div className="container server-logout">
      <Alert tone="danger" title="Déconnexion non confirmée par le serveur" live>
        <p>
          Vos données ne sont plus affichées sur cette page, mais le serveur n’a pas pu fermer votre
          session : elle peut rester active (et être rétablie au prochain chargement). Réessayez ;
          sur un poste partagé, fermez aussi complètement le navigateur.
        </p>
        <Button
          variant="secondary"
          size="sm"
          isLoading={serverLogout === 'retrying'}
          loadingLabel="Nouvelle tentative…"
          onClick={() => void retryServerLogout()}
        >
          Réessayer la déconnexion
        </Button>
      </Alert>
    </div>
  )
}
