import { useRef } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { paths } from '@/app/paths'
import { Alert, Button, ButtonLink, EmptyState, ErrorState, LoadingState } from '@/components/ui'
import { catalogueReturnState } from '@/features/catalogue/catalogueReturn'
import { CatalogueFilters } from '@/features/catalogue/CatalogueFilters'
import {
  EMPTY_CRITERIA,
  countActiveFilters,
  readCriteria,
  readPage,
  readView,
  restrictToOptions,
  writeCriteria,
  type CatalogueCriteria,
  type CatalogueView,
} from '@/features/catalogue/catalogueParams'
import { UniversityCard } from '@/features/catalogue/UniversityCard'
import {
  useCatalogueFilterOptions,
  useUniversityCatalogue,
} from '@/features/catalogue/useUniversityCatalogue'
import { CatalogueMapView } from '@/features/map/CatalogueMapView'
import { useApi } from '@/services/api/useApi'

function resultSummary(total: number, criteria: CatalogueCriteria): string {
  const plural = total > 1 ? 's' : ''
  const filters = countActiveFilters(criteria)
  const parts = [`${total} destination${plural} trouvée${plural}`]
  if (criteria.search) parts.push(`pour « ${criteria.search} »`)
  if (filters > 0) parts.push(`avec ${filters} filtre${filters > 1 ? 's' : ''}`)
  return `${parts.join(' ')}.`
}

export function CataloguePage() {
  const api = useApi()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const filterOptions = useCatalogueFilterOptions()
  const criteria = restrictToOptions(
    readCriteria(searchParams),
    filterOptions.status === 'success' ? filterOptions.data : null,
  )
  const page = readPage(searchParams)
  const view = readView(searchParams)
  const catalogue = useUniversityCatalogue(criteria, page)
  // Les boutons de pagination et « Réessayer » disparaissent pendant le rechargement : le focus
  // est déplacé sur la zone de résultats (stable) pour ne pas retomber sur <body>.
  const resultsRef = useRef<HTMLDivElement>(null)
  const isDemo = api.mode === 'mock'
  const resultsTitle = isDemo ? 'Destinations partenaires (fictives)' : 'Destinations partenaires'

  function applyCriteria(next: CatalogueCriteria) {
    // Tout changement de critère revient à la première page (la vue est conservée).
    setSearchParams(writeCriteria(next, 1, view))
  }

  function resetFilters() {
    applyCriteria(EMPTY_CRITERIA)
    resultsRef.current?.focus()
  }

  function goToPage(nextPage: number) {
    setSearchParams(writeCriteria(criteria, nextPage, view))
    resultsRef.current?.focus()
  }

  function changeView(next: CatalogueView) {
    setSearchParams(writeCriteria(criteria, next === 'list' ? page : 1, next))
  }

  function retry() {
    catalogue.retry()
    resultsRef.current?.focus()
  }

  const result = catalogue.status === 'success' ? catalogue.data : null
  const pageOutOfRange = result !== null && result.items.length === 0 && result.totalItems > 0

  let content
  if (view === 'map') {
    content = (
      <CatalogueMapView criteria={criteria} linkState={catalogueReturnState(location.search)} />
    )
  } else if (catalogue.status === 'loading') {
    content = <LoadingState />
  } else if (catalogue.status === 'error') {
    content = <ErrorState message={catalogue.error} onRetry={retry} />
  } else if (pageOutOfRange) {
    content = (
      <EmptyState
        title="Cette page n’existe pas"
        description={`Les résultats tiennent sur ${result.totalPages} page${result.totalPages > 1 ? 's' : ''}.`}
        action={
          <Button variant="secondary" onClick={() => goToPage(1)}>
            Revenir à la première page
          </Button>
        }
      />
    )
  } else if (!result || result.items.length === 0) {
    content = (
      <EmptyState
        title="Aucune destination trouvée"
        description={
          criteria.search || countActiveFilters(criteria) > 0
            ? 'Essayez un autre terme, retirez un filtre ou réinitialisez les filtres.'
            : 'Aucune destination n’est encore publiée.'
        }
        action={
          criteria.search || countActiveFilters(criteria) > 0 ? (
            <Button variant="secondary" onClick={resetFilters}>
              Réinitialiser les filtres
            </Button>
          ) : null
        }
      />
    )
  } else {
    content = (
      <ul className="university-grid">
        {result.items.map((university) => (
          <li key={university.id}>
            <UniversityCard
              university={university}
              action={
                <ButtonLink
                  to={paths.student.university(university.id)}
                  state={catalogueReturnState(location.search)}
                  variant="secondary"
                  size="sm"
                >
                  {/* Espace hors du <span> : sinon il disparaît du nom accessible calculé. */}
                  Voir la fiche <span className="visually-hidden">de {university.name}</span>
                </ButtonLink>
              }
            />
          </li>
        ))}
      </ul>
    )
  }

  return (
    <section className="section page-section" aria-labelledby="page-title">
      <div className="container">
        <span className="eyebrow">Espace étudiant</span>
        <h1 id="page-title">Catalogue des destinations</h1>
        <p className="page-section__lead">
          Consultez les destinations proposées pour la campagne de mobilité. Dans le cadre du projet
          pédagogique, tous les partenariats sont fictifs.
        </p>

        {isDemo ? (
          <Alert tone="info" title="Données de test">
            Les établissements affichés sont fictifs et générés pour tester l’interface. Ils ne
            constituent pas le catalogue réel des destinations.
          </Alert>
        ) : null}

        <CatalogueFilters
          criteria={criteria}
          options={filterOptions}
          onChange={applyCriteria}
          onReset={resetFilters}
        />

        <p className="catalogue__count" role="status">
          {result && !pageOutOfRange ? resultSummary(result.totalItems, criteria) : ''}
        </p>

        <div className="view-toggle" role="group" aria-label="Mode d’affichage">
          <Button
            variant={view === 'list' ? 'primary' : 'secondary'}
            size="sm"
            aria-pressed={view === 'list'}
            onClick={() => changeView('list')}
          >
            Liste
          </Button>
          <Button
            variant={view === 'map' ? 'primary' : 'secondary'}
            size="sm"
            aria-pressed={view === 'map'}
            onClick={() => changeView('map')}
          >
            Carte
          </Button>
        </div>

        <div
          ref={resultsRef}
          className="catalogue-results"
          role="region"
          aria-labelledby="catalogue-results-title"
          aria-busy={catalogue.status === 'loading' || undefined}
          tabIndex={-1}
        >
          <h2 id="catalogue-results-title" className="catalogue-results__title">
            {resultsTitle}
          </h2>
          {content}
        </div>

        {view === 'list' && result && result.totalPages > 1 && !pageOutOfRange ? (
          <nav className="pagination" aria-label="Pagination du catalogue">
            <Button
              variant="secondary"
              size="sm"
              disabled={result.page <= 1}
              onClick={() => goToPage(result.page - 1)}
            >
              Page précédente
            </Button>
            <p>
              Page {result.page} sur {result.totalPages}
            </p>
            <Button
              variant="secondary"
              size="sm"
              disabled={result.page >= result.totalPages}
              onClick={() => goToPage(result.page + 1)}
            >
              Page suivante
            </Button>
          </nav>
        ) : null}
      </div>
    </section>
  )
}
