import type { ReactNode } from 'react'
import { useLocation, useParams } from 'react-router'
import { Alert, Badge, ButtonLink, ErrorState, LoadingState, TextLink } from '@/components/ui'
import { catalogueReturnUrl } from '@/features/catalogue/catalogueReturn'
import {
  NOT_PROVIDED,
  continentLabels,
  durationLabels,
  formatCostOfLiving,
  formatEnglishLevel,
  formatLocation,
  formatTeachingLanguages,
} from '@/features/catalogue/labels'
import { UniversityImage } from '@/features/catalogue/UniversityImage'
import { AddToWishesButton } from '@/features/wishes/AddToWishesButton'
import { useAsyncResource } from '@/hooks/useAsyncResource'
import { isValidCoordinates } from '@/lib/geo'
import { useApi } from '@/services/api/useApi'
import type { University } from '@/types/domain'

function Missing() {
  return <span className="detail__missing">{NOT_PROVIDED}</span>
}

function textOrMissing(value: string | null | undefined): ReactNode {
  return value && value.trim() ? value : <Missing />
}

function formatCoordinates(university: University): ReactNode {
  if (!university.coordinates) return <Missing />
  if (!isValidCoordinates(university.coordinates)) {
    return <span className="detail__missing">Coordonnées invalides (non affichées)</span>
  }
  const { latitude, longitude } = university.coordinates
  const lat = `${Math.abs(latitude).toLocaleString('fr-FR')}° ${latitude >= 0 ? 'N' : 'S'}`
  const lng = `${Math.abs(longitude).toLocaleString('fr-FR')}° ${longitude >= 0 ? 'E' : 'O'}`
  return `${lat}, ${lng}`
}

function Fact({ term, children }: Readonly<{ term: string; children: ReactNode }>) {
  return (
    <div className="detail__fact">
      <dt>{term}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function Sources({ university }: Readonly<{ university: University }>) {
  if (university.isFictional) {
    return (
      <p>
        Aucune source : établissement <strong>fictif</strong> créé pour les tests. Ces informations
        ne décrivent aucun établissement réel.
      </p>
    )
  }
  const sources = [...university.sources]
  if (sources.length === 0 && university.sourceUrl) {
    sources.push({ label: 'Source principale', url: university.sourceUrl, consultedOn: null })
  }
  if (sources.length === 0) {
    return (
      <Alert tone="warning" title="Sources non communiquées">
        Les informations de cette fiche n’indiquent pas leur source : vérifiez-les auprès du service
        des relations internationales avant de faire un choix.
      </Alert>
    )
  }
  return (
    <ul className="detail__sources">
      {sources.map((source) => (
        <li key={source.url}>
          <TextLink to={source.url} external>
            {source.label}
          </TextLink>
          {source.consultedOn ? (
            <>
              {' '}
              (consultée le{' '}
              <time dateTime={source.consultedOn}>
                {new Date(source.consultedOn).toLocaleDateString('fr-FR', { timeZone: 'UTC' })}
              </time>
              )
            </>
          ) : null}
        </li>
      ))}
    </ul>
  )
}

function UniversityDetail({ university }: Readonly<{ university: University }>) {
  const continent = university.continent ? continentLabels[university.continent] : null
  return (
    <>
      <div className="detail__header">
        <h1 id="page-title">{university.name}</h1>
        {university.isFictional ? <Badge tone="info">Fictive · données de test</Badge> : null}
        <p className="detail__location">
          {formatLocation(university)}
          {continent ? ` · ${continent}` : null}
        </p>
      </div>

      {university.isFictional ? (
        <Alert tone="info" title="Établissement fictif">
          Fiche générée pour tester l’interface : aucune de ces informations ne décrit un
          établissement réel.
        </Alert>
      ) : null}

      <UniversityImage image={university.image} />

      <div className="detail__layout">
        <div className="detail__main">
          <section aria-labelledby="detail-description">
            <h2 id="detail-description">Présentation</h2>
            <p>{textOrMissing(university.description)}</p>
          </section>

          <section aria-labelledby="detail-disciplines">
            <h2 id="detail-disciplines">Disciplines</h2>
            {university.disciplines.length > 0 ? (
              <ul className="detail__tags">
                {university.disciplines.map((discipline) => (
                  <li key={discipline}>{discipline}</li>
                ))}
              </ul>
            ) : (
              <p>
                <Missing />
              </p>
            )}
          </section>

          <section aria-labelledby="detail-access">
            <h2 id="detail-access">Langues et conditions d’accès</h2>
            <dl className="detail__facts">
              <Fact term="Langues d’enseignement">
                {formatTeachingLanguages(university.teachingLanguages)}
              </Fact>
              <Fact term="Niveau d’anglais exigé">
                {formatEnglishLevel(university.englishLevel)}
              </Fact>
              <Fact term="Conditions d’accès">
                {textOrMissing(university.admissionRequirements)}
              </Fact>
              <Fact term="Places proposées">{university.seats}</Fact>
            </dl>
          </section>

          <section aria-labelledby="detail-stay">
            <h2 id="detail-stay">Séjour, coût de la vie et frais</h2>
            <dl className="detail__facts">
              <Fact term="Durée">
                {university.durations.length > 0 ? (
                  university.durations.map((duration) => durationLabels[duration]).join(' ou ')
                ) : (
                  <Missing />
                )}
              </Fact>
              <Fact term="Coût de la vie">{formatCostOfLiving(university)}</Fact>
              <Fact term="Frais de scolarité">{textOrMissing(university.tuitionFees)}</Fact>
            </dl>
          </section>

          <section aria-labelledby="detail-location">
            <h2 id="detail-location">Localisation</h2>
            <dl className="detail__facts">
              <Fact term="Ville">{textOrMissing(university.city)}</Fact>
              <Fact term="Pays">{textOrMissing(university.countryName)}</Fact>
              <Fact term="Continent">{continent ?? <Missing />}</Fact>
              <Fact term="Coordonnées">{formatCoordinates(university)}</Fact>
            </dl>
          </section>

          <section aria-labelledby="detail-sources">
            <h2 id="detail-sources">Sources</h2>
            <Sources university={university} />
          </section>
        </div>

        <aside className="detail__aside" aria-labelledby="detail-wishes">
          <h2 id="detail-wishes">Mes vœux</h2>
          <AddToWishesButton universityId={university.id} universityName={university.name} />
        </aside>
      </div>
    </>
  )
}

export function UniversityDetailPage() {
  const { universityId = '' } = useParams()
  const location = useLocation()
  const api = useApi()
  const resource = useAsyncResource(
    (signal) => api.universities.get(universityId, { signal }),
    [api.mode, universityId],
  )
  const backUrl = catalogueReturnUrl(location.state)
  const keepsFilters = backUrl.includes('?')

  let content: ReactNode
  if (resource.status === 'loading') {
    content = (
      <>
        <h1 id="page-title" className="visually-hidden">
          Fiche destination
        </h1>
        <LoadingState label="Chargement de la fiche…" />
      </>
    )
  } else if (resource.status === 'error' && resource.errorStatus === 404) {
    content = (
      <>
        <h1 id="page-title">Destination introuvable</h1>
        <p>Cette destination n’existe pas ou n’est plus proposée.</p>
        <ButtonLink to={backUrl}>Revenir au catalogue</ButtonLink>
      </>
    )
  } else if (resource.status === 'error') {
    content = (
      <>
        <h1 id="page-title">Fiche destination</h1>
        <ErrorState message={resource.error} onRetry={resource.retry} />
      </>
    )
  } else {
    content = <UniversityDetail university={resource.data} />
  }

  return (
    <section className="section page-section detail" aria-labelledby="page-title">
      <div className="container">
        <p className="detail__back">
          <ButtonLink to={backUrl} variant="ghost" size="sm">
            ← Retour au catalogue{keepsFilters ? ' (filtres conservés)' : ''}
          </ButtonLink>
        </p>
        {content}
      </div>
    </section>
  )
}
