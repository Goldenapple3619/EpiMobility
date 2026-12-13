import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router'
import { paths } from '@/app/paths'
import { Alert, EmptyState, ErrorState, LoadingState } from '@/components/ui'
import { formatLocation } from '../catalogue/labels'
import type { CatalogueCriteria } from '../catalogue/catalogueParams'
import { toMapPoints } from './mapPoints'
import { useCatalogueMapData } from './useCatalogueMapData'

// Chargée à la demande : le fond de carte (~100 Ko) n'alourdit pas le reste de l'application.
const WorldMap = lazy(() => import('./WorldMap'))

const LIST_ID = 'catalogue-map-list'

type CatalogueMapViewProps = Readonly<{
  criteria: CatalogueCriteria
  /** État transmis aux fiches pour revenir au catalogue avec les mêmes filtres. */
  linkState: unknown
}>

/**
 * Vue carte du catalogue : mêmes filtres que la liste, marqueurs menant aux fiches, et liste
 * textuelle complète qui constitue l'alternative accessible (aucune information n'est
 * disponible uniquement sur la carte).
 */
export function CatalogueMapView({ criteria, linkState }: CatalogueMapViewProps) {
  const data = useCatalogueMapData(criteria, true)
  const [highlightedId, setHighlightedId] = useState<string | null>(null)

  if (data.status === 'loading') return <LoadingState label="Chargement de la carte…" />
  if (data.status === 'error') return <ErrorState message={data.error} onRetry={data.retry} />
  if (!data.data || data.data.universities.length === 0) {
    return (
      <EmptyState
        title="Aucune destination trouvée"
        description="Modifiez ou réinitialisez les filtres pour afficher des destinations."
      />
    )
  }

  const { universities, truncated, totalItems } = data.data
  const { points, excluded } = toMapPoints(universities)
  const excludedIds = new Set(excluded.map((item) => item.id))

  return (
    <div className="catalogue-map">
      <a className="catalogue-map__skip" href={`#${LIST_ID}`}>
        Passer la carte et aller à la liste des destinations
      </a>

      {truncated ? (
        <Alert tone="warning" title="Carte partielle">
          {universities.length} destinations affichées sur {totalItems}. Affinez les filtres pour
          tout afficher.
        </Alert>
      ) : null}
      {excluded.length > 0 ? (
        <Alert tone="info" title="Positions indisponibles">
          {excluded.length} destination{excluded.length > 1 ? 's' : ''} sans coordonnées valides
          {excluded.length > 1 ? ' ne figurent' : ' ne figure'} pas sur la carte ; elles restent
          dans la liste ci-dessous.
        </Alert>
      ) : null}

      <Suspense fallback={<LoadingState label="Chargement du fond de carte…" />}>
        <WorldMap
          points={points}
          linkState={linkState}
          getHref={paths.student.university}
          highlightedId={highlightedId}
          onHighlight={setHighlightedId}
        />
      </Suspense>
      <p className="catalogue-map__legend">
        {points.length} destination{points.length > 1 ? 's' : ''} sur la carte. Fond de carte :
        Natural Earth (domaine public). Positions approximatives.
      </p>

      <section className="catalogue-map__list" aria-labelledby={`${LIST_ID}-title`}>
        <h3 id={`${LIST_ID}-title`}>Liste des destinations ({universities.length})</h3>
        <ol id={LIST_ID} tabIndex={-1}>
          {universities.map((university) => (
            <li
              key={university.id}
              className={university.id === highlightedId ? 'is-highlighted' : undefined}
            >
              <Link
                to={paths.student.university(university.id)}
                state={linkState}
                onFocus={() => setHighlightedId(university.id)}
                onBlur={() => setHighlightedId(null)}
                onMouseEnter={() => setHighlightedId(university.id)}
                onMouseLeave={() => setHighlightedId(null)}
              >
                {university.name}
              </Link>{' '}
              <span className="catalogue-map__place">— {formatLocation(university)}</span>
              {excludedIds.has(university.id) ? (
                <span className="catalogue-map__no-position"> (position non disponible)</span>
              ) : null}
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
