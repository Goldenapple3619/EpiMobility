import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { paths } from '@/app/paths'
import { Alert, Badge, Button, ButtonLink, Modal, SelectField } from '@/components/ui'
import { isApiError } from '@/services/http/ApiError'
import { useApi } from '@/services/api/useApi'
import type { Id, University, WishCampaignStatus } from '@/types/domain'
import { formatLocation } from '../catalogue/labels'
import { MAX_WISHES, toWishInputs } from './rules'
import { useDeadlinePassed } from './useDeadlinePassed'
import {
  addWish,
  canSubmit,
  moveWish,
  removeWish,
  replaceWish,
  sameOrder,
  type DraftResult,
} from './wishDraft'

const ADD_SELECT_ID = 'wish-add-select'

type Feedback = Readonly<{ tone: 'success' | 'danger' | 'warning'; message: string }> | null

/** Cible de focus après une opération (l'élément focalisé peut avoir disparu ou bougé). */
type FocusTarget = Readonly<{ id: Id; control: 'up' | 'down' | 'remove' | 'replace' }> | 'add'

function controlId(id: Id, control: 'up' | 'down' | 'remove' | 'replace') {
  return `wish-${id}-${control}`
}

function serverMessage(error: unknown): string {
  if (!isApiError(error)) return 'L’opération n’a pas abouti. Réessayez dans quelques instants.'
  const detail = error.fieldErrors[0]?.message
  return detail ? `${error.message} ${detail}` : error.message
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('fr-FR', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Europe/Paris',
  })
}

type WishEditorProps = Readonly<{
  initialStatus: WishCampaignStatus
  initialSavedIds: readonly Id[]
  universities: readonly University[]
}>

/**
 * Éditeur des vœux : brouillon local (0 à 5 vœux) enregistré à la demande, réorganisation par
 * boutons « Monter » / « Descendre » (sans glisser-déposer), validation finale à exactement 5.
 * Après chaque action, le focus reste sur un élément stable et un message est annoncé.
 */
export function WishEditor({ initialStatus, initialSavedIds, universities }: WishEditorProps) {
  const api = useApi()
  const [status, setStatus] = useState(initialStatus)
  const [savedIds, setSavedIds] = useState<readonly Id[]>(initialSavedIds)
  const [draft, setDraft] = useState<readonly Id[]>(initialSavedIds)
  const [addChoice, setAddChoice] = useState('')
  const [addError, setAddError] = useState<string | null>(null)
  const [replacing, setReplacing] = useState<Readonly<{
    id: Id
    choice: string
    error: string | null
  }> | null>(null)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [announcement, setAnnouncement] = useState('')
  const [busy, setBusy] = useState<'save' | 'submit' | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const pendingFocus = useRef<FocusTarget | null>(null)

  const byId = new Map(universities.map((university) => [university.id, university]))
  const nameOf = (id: Id) => byId.get(id)?.name ?? `Destination indisponible (${id})`
  const dirty = !sameOrder(draft, savedIds)
  // Recalculé à l'échéance : la page passe en lecture seule si la campagne expire pendant l'édition.
  const deadlinePassed = useDeadlinePassed(status.deadline)
  const readOnly = !status.eligible || deadlinePassed

  // Expiration pendant l'utilisation : les commandes disparaissent. Le message est annoncé et
  // reçoit le focus si celui-ci a été perdu (jamais sur <body>).
  const deadlineNoticeRef = useRef<HTMLDivElement>(null)
  const [passedAtOpening] = useState(deadlinePassed)
  const expiredDuringUse = deadlinePassed && !passedAtOpening
  const deadlineSeen = useRef(deadlinePassed)
  useEffect(() => {
    const justExpired = deadlinePassed && !deadlineSeen.current
    deadlineSeen.current = deadlinePassed
    if (!justExpired) return
    const active = document.activeElement
    if (!active || active === document.body || !active.isConnected)
      deadlineNoticeRef.current?.focus()
  }, [deadlinePassed])
  const isFull = draft.length >= MAX_WISHES

  // Focus différé : appliqué après le rendu qui a déplacé ou retiré l'élément.
  useEffect(() => {
    const target = pendingFocus.current
    if (!target) return
    pendingFocus.current = null
    const element =
      target === 'add'
        ? document.getElementById(ADD_SELECT_ID)
        : document.getElementById(controlId(target.id, target.control))
    element?.focus()
  })

  // Quitter la page avec un brouillon non enregistré : avertissement natif du navigateur.
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  function apply(result: DraftResult, message: string, focus: FocusTarget | null): boolean {
    if (!result.ok) {
      setFeedback({ tone: 'danger', message: result.error })
      return false
    }
    setDraft(result.draft)
    setFeedback(null)
    setAnnouncement(message)
    pendingFocus.current = focus
    return true
  }

  function handleAdd() {
    const result = addWish(draft, addChoice || null)
    if (!result.ok) {
      setAddError(result.error)
      return
    }
    setAddError(null)
    setAddChoice('')
    apply(
      result,
      `Ajout de ${nameOf(addChoice)} en position ${result.draft.length}. Brouillon non enregistré.`,
      result.draft.length >= MAX_WISHES ? { id: addChoice, control: 'remove' } : 'add',
    )
  }

  function handleMove(index: number, direction: -1 | 1) {
    const id = draft[index]
    const newIndex = index + direction
    const result = moveWish(draft, index, direction)
    // Garde le focus sur le même bouton s'il reste actif, sinon sur le bouton opposé
    // (« Monter » devient inactif en tête de liste, « Descendre » en fin de liste).
    let control: 'up' | 'down' = direction === -1 ? 'up' : 'down'
    if (control === 'up' && newIndex === 0) control = 'down'
    if (control === 'down' && newIndex === draft.length - 1) control = 'up'
    apply(result, `${nameOf(id)} : nouvelle position ${newIndex + 1} sur ${draft.length}.`, {
      id,
      control,
    })
  }

  function handleRemove(index: number) {
    const id = draft[index]
    const result = removeWish(draft, index)
    if (!result.ok) return
    const next = result.draft[index] ?? result.draft[index - 1]
    apply(
      result,
      `Retrait de ${nameOf(id)}. ${result.draft.length} vœu${result.draft.length > 1 ? 'x' : ''} restant${result.draft.length > 1 ? 's' : ''}.`,
      next ? { id: next, control: 'remove' } : 'add',
    )
  }

  function handleReplace(index: number) {
    if (!replacing) return
    const previous = draft[index]
    const result = replaceWish(draft, index, replacing.choice || null)
    if (!result.ok) {
      setReplacing({ ...replacing, error: result.error })
      return
    }
    setReplacing(null)
    apply(
      result,
      `Remplacement de ${nameOf(previous)} par ${nameOf(replacing.choice)} en position ${index + 1}.`,
      { id: replacing.choice, control: 'replace' },
    )
  }

  async function save(): Promise<boolean> {
    setBusy('save')
    setFeedback(null)
    try {
      await api.wishes.replaceMine(toWishInputs(draft))
      setSavedIds(draft)
      setStatus((current) => ({ ...current, submittedAt: null }))
      setFeedback({
        tone: 'success',
        message:
          draft.length === MAX_WISHES
            ? 'Brouillon enregistré. Vous pouvez maintenant valider vos 5 vœux.'
            : `Brouillon enregistré (${draft.length} vœu${draft.length > 1 ? 'x' : ''} sur ${MAX_WISHES}).`,
      })
      return true
    } catch (error) {
      setFeedback({
        tone: 'danger',
        message: `${serverMessage(error)} Vos modifications sont conservées sur cette page : réessayez.`,
      })
      return false
    } finally {
      setBusy(null)
    }
  }

  function requestSubmit() {
    if (!canSubmit(draft)) {
      setFeedback({
        tone: 'danger',
        message: `La validation exige exactement ${MAX_WISHES} vœux (actuellement ${draft.length}). Un brouillon incomplet peut être enregistré.`,
      })
      return
    }
    setConfirmOpen(true)
  }

  async function submit() {
    setConfirmOpen(false)
    if (dirty && !(await save())) return
    setBusy('submit')
    try {
      const next = await api.wishes.submitMine()
      setStatus(next)
      setFeedback({ tone: 'success', message: 'Vos 5 vœux sont validés.' })
    } catch (error) {
      setFeedback({ tone: 'danger', message: serverMessage(error) })
    } finally {
      setBusy(null)
    }
  }

  const available = universities.filter((university) => !draft.includes(university.id))
  const options = available.map((university) => ({
    value: university.id,
    label: `${university.name} — ${university.countryName}`,
  }))

  return (
    <div className="wishes">
      <p className="visually-hidden" role="status">
        {announcement}
      </p>

      <div className="wishes__summary">
        <p className="wishes__count">
          <strong>
            {draft.length} vœu{draft.length > 1 ? 'x' : ''} sur {MAX_WISHES}
          </strong>
          {status.deadline ? <> · date limite : {formatDate(status.deadline)}</> : null}
        </p>
        {status.submittedAt && !dirty ? (
          <Badge tone="success">Validés le {formatDate(status.submittedAt)}</Badge>
        ) : (
          <Badge tone="warning">Non validés</Badge>
        )}
        {dirty ? <Badge tone="warning">Modifications non enregistrées</Badge> : null}
      </div>

      {!status.eligible ? (
        <Alert tone="warning" title="Vous n’êtes pas éligible à cette campagne">
          {status.ineligibilityReason ?? 'Motif non communiqué.'} Vos vœux sont affichés en lecture
          seule. Contactez le service des relations internationales.
        </Alert>
      ) : deadlinePassed ? (
        <div ref={deadlineNoticeRef} tabIndex={-1} className="wishes__deadline">
          <Alert tone="warning" title="Date limite dépassée" live={expiredDuringUse}>
            Les vœux ne peuvent plus être modifiés.
            {expiredDuringUse && dirty
              ? ' Les modifications non enregistrées n’ont pas été transmises : seul le dernier brouillon enregistré est pris en compte.'
              : null}
          </Alert>
        </div>
      ) : null}

      {feedback ? (
        <Alert
          tone={feedback.tone}
          live
          onDismiss={() => setFeedback(null)}
          title={feedback.tone === 'danger' ? 'Action impossible' : undefined}
        >
          {feedback.message}
        </Alert>
      ) : null}

      {draft.length === 0 ? (
        <div className="wishes__empty">
          <p>
            <strong>Aucun vœu pour le moment.</strong> Ajoutez jusqu’à {MAX_WISHES} destinations
            ci-dessous ou depuis le catalogue.
          </p>
        </div>
      ) : (
        <ol className="wishes__list" aria-label="Vœux classés par ordre de préférence">
          {draft.map((id, index) => {
            const university = byId.get(id)
            const name = nameOf(id)
            const isReplacing = replacing?.id === id
            return (
              <li key={id} className="wishes__item">
                <span className="wishes__rank" aria-hidden="true">
                  {index + 1}
                </span>
                <div className="wishes__body">
                  <p className="wishes__name">
                    <span className="visually-hidden">Rang {index + 1} : </span>
                    {university ? <Link to={paths.student.university(id)}>{name}</Link> : name}
                  </p>
                  {university ? (
                    <p className="wishes__place">{formatLocation(university)}</p>
                  ) : null}

                  {isReplacing ? (
                    <div className="wishes__replace">
                      <SelectField
                        id={`wish-${id}-replace-select`}
                        label={`Remplacer « ${name} » par`}
                        placeholder="Choisir une destination"
                        options={options}
                        value={replacing.choice}
                        error={replacing.error ?? undefined}
                        onChange={(event) =>
                          setReplacing({ id, choice: event.target.value, error: null })
                        }
                      />
                      <div className="wishes__buttons">
                        <Button size="sm" onClick={() => handleReplace(index)}>
                          Confirmer le remplacement
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setReplacing(null)
                            pendingFocus.current = { id, control: 'replace' }
                          }}
                        >
                          Annuler
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>

                {readOnly || isReplacing ? null : (
                  <div className="wishes__buttons" role="group" aria-label={`Actions pour ${name}`}>
                    <Button
                      id={controlId(id, 'up')}
                      size="sm"
                      variant="secondary"
                      disabled={index === 0}
                      onClick={() => handleMove(index, -1)}
                    >
                      Monter <span className="visually-hidden">{name}</span>
                    </Button>
                    <Button
                      id={controlId(id, 'down')}
                      size="sm"
                      variant="secondary"
                      disabled={index === draft.length - 1}
                      onClick={() => handleMove(index, 1)}
                    >
                      Descendre <span className="visually-hidden">{name}</span>
                    </Button>
                    <Button
                      id={controlId(id, 'replace')}
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setReplacing({ id, choice: '', error: null })
                        setFeedback(null)
                      }}
                    >
                      Remplacer <span className="visually-hidden">{name}</span>
                    </Button>
                    <Button
                      id={controlId(id, 'remove')}
                      size="sm"
                      variant="danger"
                      onClick={() => handleRemove(index)}
                    >
                      Retirer <span className="visually-hidden">{name}</span>
                    </Button>
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}

      {readOnly ? null : (
        <section className="wishes__add" aria-labelledby="wish-add-title">
          <h2 id="wish-add-title">Ajouter une destination</h2>
          {isFull ? (
            <p>
              Maximum atteint : {MAX_WISHES} vœux. Retirez ou remplacez une destination pour en
              choisir une autre.
            </p>
          ) : null}
          <div className="wishes__add-row">
            <SelectField
              id={ADD_SELECT_ID}
              label="Destination à ajouter"
              hint="Les destinations déjà choisies ne sont pas proposées (aucun doublon)."
              placeholder="Choisir une destination"
              options={options}
              value={addChoice}
              disabled={isFull}
              error={addError ?? undefined}
              onChange={(event) => {
                setAddChoice(event.target.value)
                setAddError(null)
              }}
            />
            <Button variant="secondary" onClick={handleAdd} disabled={isFull}>
              Ajouter au brouillon
            </Button>
          </div>
          <p>
            <Link to={paths.student.catalogue}>Parcourir le catalogue</Link> pour comparer les
            destinations.
          </p>
        </section>
      )}

      {readOnly ? null : (
        <div className="wishes__actions">
          <Button
            variant="secondary"
            onClick={() => void save()}
            isLoading={busy === 'save'}
            loadingLabel="Enregistrement…"
            disabled={!dirty || busy !== null}
          >
            Enregistrer le brouillon
          </Button>
          <Button
            onClick={requestSubmit}
            isLoading={busy === 'submit'}
            loadingLabel="Validation…"
            disabled={busy !== null}
          >
            Valider mes {MAX_WISHES} vœux
          </Button>
          <ButtonLink to={paths.student.catalogue} variant="ghost">
            Retour au catalogue
          </ButtonLink>
        </div>
      )}

      <Modal
        open={confirmOpen && !readOnly}
        onClose={() => setConfirmOpen(false)}
        title="Valider vos 5 vœux ?"
        description="Votre classement sera transmis pour l’affectation. Vous pourrez encore le modifier avant la date limite, mais il faudra alors le valider de nouveau."
        actions={
          <>
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>
              Annuler
            </Button>
            <Button onClick={() => void submit()}>Confirmer la validation</Button>
          </>
        }
      >
        <ol className="wishes__confirm">
          {draft.map((id) => (
            <li key={id}>{nameOf(id)}</li>
          ))}
        </ol>
      </Modal>
    </div>
  )
}
