import type { InjectionKey } from 'vue'
import type { GalleryLayout, GalleryPerView } from './gallery'

/** One image the renderer is about to show, as `imageSources` is asked about it. */
export type ImageSourceRequest = {
  /** The image's address, as in the document. */
  src: string
  /** Its size in pixels, when the document has it. */
  width?: number
  height?: number
} & (
  | {
    /** A single image. */
    kind: 'image'
    /** Its width as a percentage of the column, when the author set one. */
    displayWidth?: number
  }
  | {
    /** One image of a gallery. */
    kind: 'gallery'
    layout: GalleryLayout
    /** For a carousel, how many show at once; otherwise 1. */
    perView: GalleryPerView
    /** How many images the gallery has. */
    count: number
  }
)

/** What a site gives back: the `<img>`'s `srcset` and `sizes`. Either may be left out. */
export interface ImageSources {
  srcset?: string
  sizes?: string
}

/**
 * Asked once for each image a `RichRenderer` shows. Return `undefined` to leave the image as it is.
 * Give the same function on server and client, so hydration matches.
 */
export type ImageSourcesResolver = (image: ImageSourceRequest) => ImageSources | null | undefined

export const ImageSourcesKey: InjectionKey<() => ImageSourcesResolver | undefined> = Symbol('ImageSources')

/** The attributes to add to an `<img>`: only non-empty strings, so a site's slip adds nothing. */
export function imageSourceAttrs(resolver: ImageSourcesResolver | undefined, image: ImageSourceRequest): ImageSources {
  const sources = resolver?.(image)
  const attrs: ImageSources = {}
  if (!sources)
    return attrs
  for (const key of ['srcset', 'sizes'] as const) {
    const value = sources[key]
    if (typeof value === 'string' && value.trim())
      attrs[key] = value.trim()
  }
  return attrs
}
