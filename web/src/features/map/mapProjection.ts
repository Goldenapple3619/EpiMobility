import { geoNaturalEarth1, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import land110m from 'world-atlas/land-110m.json'
import type { MapPoint } from './mapPoints'

/**
 * Fond de carte et projection. Natural Earth 1:110m (domaine public) via `world-atlas` (ISC) ;
 * projection Natural Earth via `d3-geo` (ISC), qui découpe correctement l'antiméridien.
 */
export const WIDTH = 960
export const HEIGHT = 500
export const MIN_ZOOM = 1
export const MAX_ZOOM = 8

const projection = geoNaturalEarth1().fitExtent(
  [
    [8, 8],
    [WIDTH - 8, HEIGHT - 8],
  ],
  { type: 'Sphere' },
)
const pathGenerator = geoPath(projection)
const topology = land110m as unknown as Topology<{ land: GeometryCollection }>
export const LAND_PATH = pathGenerator(feature(topology, topology.objects.land)) ?? ''
export const SPHERE_PATH = pathGenerator({ type: 'Sphere' }) ?? ''

export type View = Readonly<{ zoom: number; x: number; y: number }>
export const INITIAL_VIEW: View = { zoom: 1, x: WIDTH / 2, y: HEIGHT / 2 }

/** Projette une coordonnée validée ; `null` si la projection échoue (défense en profondeur). */
export function projectPoint(point: MapPoint): readonly [number, number] | null {
  const projected = projection([point.coordinates.longitude, point.coordinates.latitude])
  if (!projected || !projected.every(Number.isFinite)) return null
  return projected
}
