'use client'

import type { Ref } from 'react'
import Image, { type ImageLoaderProps, type ImageProps } from 'next/image'
import { cmsImageUrl, isCmsImageUrl } from '@ahoy/shared'
import { canOptimizeImage } from '@/lib/blogFormat'

const cmsLoader = ({ src, width, quality }: ImageLoaderProps) => cmsImageUrl(src, width, quality)

/**
 * A photo from the CMS or the site's own files. One from Sanity is resized by Sanity's own CDN, straight to the browser at
 * the size it needs; others go through Next's optimiser when it is allowed to fetch them.
 * `position` is the editor's focus point, for frames that cut the photo.
 */
export default function CmsImage({ src, position, alt, imgRef, ...rest }: Omit<ImageProps, 'src' | 'loader' | 'unoptimized'> & { src: string; position?: string; imgRef?: Ref<HTMLImageElement> }) {
  const style = position ? { objectPosition: position } : undefined
  if (isCmsImageUrl(src)) return <Image {...rest} ref={imgRef} src={src} alt={alt} loader={cmsLoader} style={style} />
  return <Image {...rest} ref={imgRef} src={src} alt={alt} style={style} unoptimized={!canOptimizeImage(src)} />
}
