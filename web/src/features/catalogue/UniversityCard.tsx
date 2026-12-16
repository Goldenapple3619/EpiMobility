import type { ReactNode } from 'react'
import { Badge } from '@/components/ui'
import type { University } from '@/types/domain'
import {
  continentLabels,
  formatCostOfLiving,
  formatEnglishLevel,
  formatLocation,
  formatTeachingLanguages,
} from './labels'

type UniversityCardProps = Readonly<{
  university: University
  /** Lien ou action vers la fiche détaillée (ajouté par la fiche, WEB-10). */
  action?: ReactNode
}>

/** Carte de destination : chaque information absente est signalée « Non renseigné ». */
export function UniversityCard({ university, action }: UniversityCardProps) {
  const continent = university.continent ? continentLabels[university.continent] : null
  return (
    <article className="university-card">
      <div className="university-card__header">
        <h3 className="university-card__title">{university.name}</h3>
        {university.isFictional ? <Badge tone="info">Fictive · données de test</Badge> : null}
      </div>
      <p className="university-card__location">
        {formatLocation(university)}
        {continent ? <span className="university-card__continent"> · {continent}</span> : null}
      </p>
      <dl className="university-card__facts">
        <div>
          <dt>Langues d’enseignement</dt>
          <dd>{formatTeachingLanguages(university.teachingLanguages)}</dd>
        </div>
        <div>
          <dt>Anglais exigé</dt>
          <dd>{formatEnglishLevel(university.englishLevel)}</dd>
        </div>
        <div>
          <dt>Coût de la vie</dt>
          <dd>{formatCostOfLiving(university)}</dd>
        </div>
        <div>
          <dt>Places</dt>
          <dd>{university.seats}</dd>
        </div>
      </dl>
      {action ? <div className="university-card__action">{action}</div> : null}
    </article>
  )
}
