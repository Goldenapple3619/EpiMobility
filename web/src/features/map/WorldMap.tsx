import { useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui'
import {
  HEIGHT,
  INITIAL_VIEW,
  LAND_PATH,
  MAX_ZOOM,
  MIN_ZOOM,
  SPHERE_PATH,
  WIDTH,
  projectPoint,
  type View,
} from './mapProjection'
import type { MapPoint } from './mapPoints'

/**
 * Carte du monde en SVG, entièrement locale : aucune tuile ni requête externe (compatible avec
 * la CSP `default-src 'self'`), aucun style en ligne (attributs SVG uniquement).
 * Fond : Natural Earth 1:110m (domaine public) via `world-atlas` (ISC) ;
 * projection Natural Earth via `d3-geo` (ISC), qui découpe correctement l'antiméridien.
 */

function clampView(view: View): View {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.zoom))
  const halfW = WIDTH / zoom / 2
  const halfH = HEIGHT / zoom / 2
  return {
    zoom,
    x: Math.min(WIDTH - halfW, Math.max(halfW, view.x)),
    y: Math.min(HEIGHT - halfH, Math.max(halfH, view.y)),
  }
}

type WorldMapProps = Readonly<{
  points: readonly MapPoint[]
  /** Construit le lien vers la fiche (conserve les filtres du catalogue). */
  linkState?: unknown
  getHref: (id: string) => string
  highlightedId: string | null
  onHighlight: (id: string | null) => void
}>

export default function WorldMap({
  points,
  linkState,
  getHref,
  highlightedId,
  onHighlight,
}: WorldMapProps) {
  const [view, setView] = useState<View>(INITIAL_VIEW)
  const [drag, setDrag] = useState<Readonly<{ x: number; y: number; view: View }> | null>(null)

  const projected = useMemo(
    () =>
      points.flatMap((point) => {
        const xy = projectPoint(point)
        return xy ? [{ point, x: xy[0], y: xy[1] }] : []
      }),
    [points],
  )

  const w = WIDTH / view.zoom
  const h = HEIGHT / view.zoom
  const viewBox = `${view.x - w / 2} ${view.y - h / 2} ${w} ${h}`
  const radius = 5 / Math.sqrt(view.zoom)

  function zoomBy(factor: number) {
    setView((current) => clampView({ ...current, zoom: current.zoom * factor }))
  }

  function pan(dx: number, dy: number) {
    setView((current) =>
      clampView({ ...current, x: current.x + (dx * w) / 4, y: current.y + (dy * h) / 4 }),
    )
  }

  // Sur un marqueur focalisé au clavier : recentre la vue s'il est hors du cadre.
  function ensureVisible(x: number, y: number) {
    const inside = Math.abs(x - view.x) < w / 2 - 10 && Math.abs(y - view.y) < h / 2 - 10
    if (!inside) setView((current) => clampView({ ...current, x, y }))
  }

  function handleKeyDown(event: KeyboardEvent<SVGSVGElement>) {
    // Flèches et +/- uniquement quand le fond de carte (pas un marqueur) a le focus.
    if (event.target !== event.currentTarget) return
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }
    if (moves[event.key]) {
      event.preventDefault()
      pan(...moves[event.key])
    } else if (event.key === '+' || event.key === '=') {
      event.preventDefault()
      zoomBy(1.5)
    } else if (event.key === '-') {
      event.preventDefault()
      zoomBy(1 / 1.5)
    }
  }

  function handlePointerDown(event: PointerEvent<SVGSVGElement>) {
    if (event.button !== 0 || (event.target as Element).closest('a')) return
    event.currentTarget.setPointerCapture?.(event.pointerId)
    setDrag({ x: event.clientX, y: event.clientY, view })
  }

  function handlePointerMove(event: PointerEvent<SVGSVGElement>) {
    if (!drag) return
    const rect = event.currentTarget.getBoundingClientRect()
    if (rect.width === 0) return
    const scale = w / rect.width
    setView(
      clampView({
        ...drag.view,
        x: drag.view.x - (event.clientX - drag.x) * scale,
        y: drag.view.y - (event.clientY - drag.y) * scale,
      }),
    )
  }

  return (
    <div className="world-map">
      <div className="world-map__controls" role="group" aria-label="Commandes de la carte">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => zoomBy(1.5)}
          disabled={view.zoom >= MAX_ZOOM}
        >
          Zoom avant
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => zoomBy(1 / 1.5)}
          disabled={view.zoom <= MIN_ZOOM}
        >
          Zoom arrière
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setView(INITIAL_VIEW)}>
          Recentrer
        </Button>
        <span className="world-map__zoom" aria-live="polite">
          Zoom × {view.zoom.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}
        </span>
      </div>
      <svg
        className={`world-map__svg${drag ? ' world-map__svg--dragging' : ''}`}
        viewBox={viewBox}
        role="group"
        aria-label={`Carte du monde : ${projected.length} destination${projected.length > 1 ? 's' : ''}. Flèches pour déplacer la carte, + et − pour zoomer, Tab pour parcourir les marqueurs.`}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={() => setDrag(null)}
        onPointerCancel={() => setDrag(null)}
      >
        <path className="world-map__sphere" d={SPHERE_PATH} aria-hidden="true" />
        <path className="world-map__land" d={LAND_PATH} aria-hidden="true" />
        {projected.map(({ point, x, y }) => {
          const active = point.id === highlightedId
          return (
            <Link
              key={point.id}
              to={getHref(point.id)}
              state={linkState}
              className={`world-map__marker${active ? ' world-map__marker--active' : ''}`}
              aria-label={`${point.name}, ${point.city}, ${point.countryName} : voir la fiche`}
              data-testid="map-marker"
              onFocus={() => {
                ensureVisible(x, y)
                onHighlight(point.id)
              }}
              onBlur={() => onHighlight(null)}
              onMouseEnter={() => onHighlight(point.id)}
              onMouseLeave={() => onHighlight(null)}
            >
              <circle cx={x} cy={y} r={active ? radius * 1.6 : radius} />
            </Link>
          )
        })}
      </svg>
    </div>
  )
}
