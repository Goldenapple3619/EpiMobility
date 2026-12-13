import { useEffect, useRef, useState } from 'react'
import { paths } from '@/app/paths'
import { Alert, Button, TextLink } from '@/components/ui'
import { useAsyncResource } from '@/hooks/useAsyncResource'
import { useApi } from '@/services/api/useApi'
import { isApiError } from '@/services/http/ApiError'
import type { Id } from '@/types/domain'
import { MAX_WISHES, orderedUniversityIds, toWishInputs } from './rules'
import { useDeadlinePassed } from './useDeadlinePassed'

type AddToWishesButtonProps = Readonly<{ universityId: Id; universityName: string }>

type Outcome = Readonly<{ tone: 'success' | 'danger'; message: string }> | null

/**
 * Ajoute la destination à la fin de la liste de vœux (brouillon). Refuse les doublons et le
 * dépassement du maximum ; le serveur reste l'autorité (`PUT /me/wishes` atomique).
 */
export function AddToWishesButton({ universityId, universityName }: AddToWishesButtonProps) {
  const api = useApi()
  // WEB-12 : statut de campagne (éligibilité, date limite) lu avec les vœux.
  const wishes = useAsyncResource(
    async (signal) => {
      const [list, status] = await Promise.all([
        api.wishes.listMine({ signal }),
        api.wishes.getStatus({ signal }),
      ])
      return { list, status }
    },
    [api.mode],
  )
  // Recalculé à l'échéance : le bouton disparaît si la campagne expire page ouverte.
  const closed = useDeadlinePassed(wishes.status === 'success' ? wishes.data.status.deadline : null)
  const [saving, setSaving] = useState(false)
  const [outcome, setOutcome] = useState<Outcome>(null)
  const [addedIds, setAddedIds] = useState<readonly Id[] | null>(null)
  // Le bouton disparaît après l'ajout : le focus passe au statut qui le remplace (jamais <body>).
  const statusRef = useRef<HTMLParagraphElement>(null)
  const focusStatusAfterAdd = useRef(false)
  useEffect(() => {
    if (addedIds && focusStatusAfterAdd.current) {
      focusStatusAfterAdd.current = false
      statusRef.current?.focus()
    }
  }, [addedIds])

  if (wishes.status === 'loading') {
    return <p className="wish-action__status">Chargement de vos vœux…</p>
  }
  if (wishes.status === 'error') {
    return (
      <Alert tone="danger" title="Vœux indisponibles">
        {wishes.error}{' '}
        <Button variant="secondary" size="sm" onClick={wishes.retry}>
          Réessayer
        </Button>
      </Alert>
    )
  }

  const current = addedIds ?? orderedUniversityIds(wishes.data.list)
  const { status } = wishes.data
  const rank = current.indexOf(universityId) + 1

  async function add() {
    if (saving) return
    setSaving(true)
    setOutcome(null)
    const next = [...current, universityId]
    try {
      await api.wishes.replaceMine(toWishInputs(next))
      focusStatusAfterAdd.current = true
      setAddedIds(next)
      setOutcome({
        tone: 'success',
        message: `Destination « ${universityName} » ajoutée à vos vœux en position ${next.length}.`,
      })
    } catch (error) {
      setOutcome({
        tone: 'danger',
        message: isApiError(error)
          ? [error.message, error.fieldErrors[0]?.message].filter(Boolean).join(' ')
          : 'L’ajout n’a pas abouti. Réessayez dans quelques instants.',
      })
    } finally {
      setSaving(false)
    }
  }

  const wishesLink = <TextLink to={paths.student.wishes}>Gérer mes vœux</TextLink>

  return (
    <div className="wish-action">
      {!status.eligible ? (
        <p className="wish-action__status">
          Vous n’êtes pas éligible à cette campagne : l’ajout de vœux est impossible. {wishesLink}
        </p>
      ) : closed ? (
        <p className="wish-action__status">
          La date limite de la campagne est dépassée : les vœux ne peuvent plus être modifiés.
        </p>
      ) : rank > 0 ? (
        <p ref={statusRef} className="wish-action__status" tabIndex={-1}>
          <strong>Déjà dans vos vœux</strong> (position {rank} sur {current.length}). {wishesLink}
        </p>
      ) : current.length >= MAX_WISHES ? (
        <p className="wish-action__status">
          Vous avez déjà {MAX_WISHES} vœux : retirez-en un pour ajouter cette destination.{' '}
          {wishesLink}
        </p>
      ) : (
        <>
          <Button onClick={add} isLoading={saving} loadingLabel="Ajout en cours…">
            Ajouter à mes vœux
          </Button>
          <p className="wish-action__hint">
            {current.length} vœu{current.length > 1 ? 'x' : ''} sur {MAX_WISHES} enregistré
            {current.length > 1 ? 's' : ''}.
          </p>
        </>
      )}
      {outcome ? (
        <Alert tone={outcome.tone} live>
          {outcome.message} {outcome.tone === 'success' ? wishesLink : null}
        </Alert>
      ) : null}
    </div>
  )
}
