import type {
  CefrLevel,
  Continent,
  CostOfLivingLevel,
  StayDuration,
  University,
} from '@/types/domain'
import { formatLanguages } from './languages'

/** Texte affiché pour toute information absente : jamais de valeur inventée. */
export const NOT_PROVIDED = 'Non renseigné'

export const continentLabels: Readonly<Record<Continent, string>> = {
  africa: 'Afrique',
  asia: 'Asie',
  europe: 'Europe',
  'north-america': 'Amérique du Nord',
  'south-america': 'Amérique du Sud',
  oceania: 'Océanie',
}

export const costOfLivingLabels: Readonly<Record<CostOfLivingLevel, string>> = {
  low: 'Faible',
  moderate: 'Intermédiaire',
  high: 'Élevé',
}

export const durationLabels: Readonly<Record<StayDuration, string>> = {
  semester: 'Un semestre',
  year: 'Une année',
}

export function formatEnglishLevel(level: CefrLevel | null): string {
  return level ? `${level} minimum` : NOT_PROVIDED
}

export function formatCostOfLiving(university: University): string {
  if (!university.costOfLiving) return NOT_PROVIDED
  const label = costOfLivingLabels[university.costOfLiving]
  const budget = university.monthlyBudgetEur
  if (!budget) return label
  const euros = new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  })
  return `${label} (environ ${euros.format(budget.min)} à ${euros.format(budget.max)} par mois)`
}

export function formatTeachingLanguages(codes: readonly string[]): string {
  return codes.length > 0 ? formatLanguages(codes) : NOT_PROVIDED
}

export function formatLocation(university: University): string {
  const parts = [university.city, university.countryName].filter(Boolean)
  return parts.length > 0 ? parts.join(', ') : NOT_PROVIDED
}
