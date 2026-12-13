import { TextLink } from '@/components/ui'
import type { UniversityImage as UniversityImageData } from '@/types/domain'
import { isImageDisplayable } from './imagePolicy'

export function UniversityImage({ image }: Readonly<{ image: UniversityImageData | null }>) {
  if (!isImageDisplayable(image)) return null
  return (
    <figure className="university-image">
      <img src={image.src} alt={image.alt} loading="lazy" decoding="async" />
      <figcaption>
        Image : {image.author}, licence{' '}
        {image.licenseUrl ? (
          <TextLink to={image.licenseUrl} external>
            {image.license}
          </TextLink>
        ) : (
          image.license
        )}{' '}
        —{' '}
        <TextLink to={image.sourceUrl} external>
          source
        </TextLink>
      </figcaption>
    </figure>
  )
}
