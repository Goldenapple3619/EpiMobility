import { isValidCoordinates } from '@/lib/geo'
import type { Coordinates, University } from '@/types/domain'

export type MapPoint = Readonly<{
  id: string
  name: string
  city: string
  countryName: string
  coordinates: Coordinates
}>

export type MapPointsResult = Readonly<{
  points: readonly MapPoint[]
  /** Destinations absentes de la carte (coordonnées manquantes ou invalides). */
  excluded: readonly Readonly<{ id: string; name: string; reason: 'missing' | 'invalid' }>[]
}>

/** Sépare les destinations plaçables sur la carte de celles sans coordonnées exploitables. */
export function toMapPoints(universities: readonly University[]): MapPointsResult {
  const points: MapPoint[] = []
  const excluded: MapPointsResult['excluded'][number][] = []
  for (const university of universities) {
    if (university.coordinates === null || university.coordinates === undefined) {
      excluded.push({ id: university.id, name: university.name, reason: 'missing' })
    } else if (!isValidCoordinates(university.coordinates)) {
      excluded.push({ id: university.id, name: university.name, reason: 'invalid' })
    } else {
      points.push({
        id: university.id,
        name: university.name,
        city: university.city,
        countryName: university.countryName,
        coordinates: university.coordinates,
      })
    }
  }
  return { points, excluded }
}
