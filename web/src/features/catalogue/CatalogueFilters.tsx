import { useState, type FormEvent } from 'react'
import { Button, SelectField, TextField } from '@/components/ui'
import type { AsyncResource } from '@/hooks/useAsyncResource'
import { CEFR_LEVELS, type UniversityFilterOptions } from '@/types/domain'
import { countActiveFilters, type CatalogueCriteria } from './catalogueParams'
import { continentLabels, costOfLivingLabels } from './labels'
import { languageName } from './languages'

export const SEARCH_INPUT_ID = 'catalogue-search'

type CatalogueFiltersProps = Readonly<{
  criteria: CatalogueCriteria
  options: AsyncResource<UniversityFilterOptions>
  onChange: (criteria: CatalogueCriteria) => void
  onReset: () => void
}>

/**
 * Recherche et filtres combinables. Chaque liste déroulante s'applique immédiatement (le nombre
 * de résultats est annoncé par la zone de statut de la page) ; la recherche s'applique à l'envoi.
 */
export function CatalogueFilters({ criteria, options, onChange, onReset }: CatalogueFiltersProps) {
  const [draft, setDraft] = useState(criteria.search)
  // Resynchronise le champ quand l'URL change (retour arrière, réinitialisation, lien partagé).
  const [syncedSearch, setSyncedSearch] = useState(criteria.search)
  if (syncedSearch !== criteria.search) {
    setSyncedSearch(criteria.search)
    setDraft(criteria.search)
  }

  const data = options.status === 'success' ? options.data : null
  const countries = (data?.countries ?? []).filter(
    (country) => !criteria.continent || country.continent === criteria.continent,
  )
  const activeCount = countActiveFilters(criteria)

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onChange({ ...criteria, search: draft.trim() })
  }

  function clearSearch() {
    setDraft('')
    onChange({ ...criteria, search: '' })
    document.getElementById(SEARCH_INPUT_ID)?.focus()
  }

  return (
    <div className="catalogue-filters">
      <form className="catalogue__search" role="search" onSubmit={handleSearch}>
        <TextField
          id={SEARCH_INPUT_ID}
          label="Rechercher une destination"
          type="search"
          hint="Nom de l’établissement ou de la ville."
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <div className="catalogue__search-actions">
          <Button type="submit">Rechercher</Button>
          {criteria.search ? (
            <Button variant="ghost" onClick={clearSearch}>
              Effacer la recherche
            </Button>
          ) : null}
        </div>
      </form>

      <fieldset className="catalogue-filters__fieldset">
        <legend>
          Filtrer les destinations
          {activeCount > 0 ? (
            <span className="catalogue-filters__count">
              {' '}
              ({activeCount} filtre{activeCount > 1 ? 's' : ''} actif{activeCount > 1 ? 's' : ''})
            </span>
          ) : null}
        </legend>
        {options.status === 'error' ? (
          <p className="catalogue-filters__notice">
            Les listes de pays et de langues n’ont pas pu être chargées : seuls les filtres
            continent, niveau d’anglais et coût de la vie sont disponibles.
          </p>
        ) : null}
        <div className="catalogue-filters__grid">
          <SelectField
            label="Continent"
            placeholder="Tous les continents"
            value={criteria.continent ?? ''}
            options={Object.entries(continentLabels).map(([value, label]) => ({ value, label }))}
            onChange={(event) => {
              const continent = (event.target.value || null) as CatalogueCriteria['continent']
              const keepCountry = data?.countries.some(
                (country) =>
                  country.code === criteria.countryCode &&
                  (!continent || country.continent === continent),
              )
              onChange({
                ...criteria,
                continent,
                countryCode: keepCountry ? criteria.countryCode : null,
              })
            }}
          />
          <SelectField
            label="Pays"
            placeholder={criteria.continent ? 'Tous les pays du continent' : 'Tous les pays'}
            value={criteria.countryCode ?? ''}
            disabled={!data}
            options={countries.map((country) => ({ value: country.code, label: country.name }))}
            onChange={(event) => onChange({ ...criteria, countryCode: event.target.value || null })}
          />
          <SelectField
            label="Langue d’enseignement"
            placeholder="Toutes les langues"
            value={criteria.language ?? ''}
            disabled={!data}
            options={(data?.languages ?? []).map((code) => ({
              value: code,
              label: languageName(code),
            }))}
            onChange={(event) => onChange({ ...criteria, language: event.target.value || null })}
          />
          <SelectField
            label="Niveau d’anglais"
            hint="Destinations dont l’exigence ne dépasse pas ce niveau."
            placeholder="Tous les niveaux"
            value={criteria.englishLevelMax ?? ''}
            options={CEFR_LEVELS.map((level) => ({ value: level, label: `${level} ou moins` }))}
            onChange={(event) =>
              onChange({
                ...criteria,
                englishLevelMax: (event.target.value ||
                  null) as CatalogueCriteria['englishLevelMax'],
              })
            }
          />
          <SelectField
            label="Coût de la vie"
            placeholder="Tous les coûts"
            value={criteria.costOfLiving ?? ''}
            options={Object.entries(costOfLivingLabels).map(([value, label]) => ({ value, label }))}
            onChange={(event) =>
              onChange({
                ...criteria,
                costOfLiving: (event.target.value || null) as CatalogueCriteria['costOfLiving'],
              })
            }
          />
        </div>
        {activeCount > 0 || criteria.search ? (
          <Button variant="secondary" size="sm" onClick={onReset}>
            Réinitialiser les filtres
          </Button>
        ) : null}
      </fieldset>
    </div>
  )
}
