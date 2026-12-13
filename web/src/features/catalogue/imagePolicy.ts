import { isBlank } from '@/lib/validation'
import type { UniversityImage } from '@/types/domain'

/**
 * Une image n'est affichée que si TOUTES les informations de réutilisation sont présentes :
 * texte alternatif, auteur, licence et source. Elle doit être servie par l'application
 * (chemin relatif `/…`) : la CSP (`img-src 'self' data:`) bloque les images externes.
 * Aucun logo d'université existante ne doit être utilisé (voir BRAND_GUIDELINES.md).
 */
export function isImageDisplayable(image: UniversityImage | null): image is UniversityImage {
  if (!image) return false
  const sameOrigin = image.src.startsWith('/') && !image.src.startsWith('//')
  return (
    sameOrigin &&
    !isBlank(image.alt) &&
    !isBlank(image.author) &&
    !isBlank(image.license) &&
    /^https:\/\//.test(image.sourceUrl)
  )
}
