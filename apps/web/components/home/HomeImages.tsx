'use client'

import type { ImageProps } from 'next/image'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { HOME_IMAGE_FILES, type HomeImageKey } from '@ahoy/shared'
import CmsImage from '@/components/cms/CmsImage'

/** Bir yerin görseli: Sanity adresi ya da sitedeki dosya. position: editörün seçtiği odak noktası. */
export interface HomeImageData {
  src: string
  width?: number
  height?: number
  alt?: string
  position?: string
}
export type HomeImageMap = Record<HomeImageKey, HomeImageData>

const Images = createContext<HomeImageMap | null>(null)

/** Ana sayfanın görsellerini (lib/cms/homeImages.ts) sayfadaki bütün bölümlere verir. */
export function HomeImagesProvider({ images, children }: { images: HomeImageMap; children: ReactNode }) {
  return <Images.Provider value={images}>{children}</Images.Provider>
}

export function useHomeImage(): (place: HomeImageKey) => HomeImageData {
  const images = useContext(Images)
  return place => images?.[place] ?? { src: HOME_IMAGE_FILES[place] }
}

/**
 * Ana sayfada adı belli bir yerin görseli. Sanity'deki dosya açılmazsa (ör. aylık kota dolarsa) sitedeki
 * ilk görsele döner; yerinde kırık görsel kalmaz.
 */
export function HomeImage({ place, alt, ...rest }: Omit<ImageProps, 'src' | 'loader' | 'unoptimized' | 'alt'> & { place: HomeImageKey; alt: string }) {
  const image = useHomeImage()(place)
  const [failed, setFailed] = useState(false)
  const ref = useRef<HTMLImageElement>(null)
  // Hata, sayfa etkileşime hazır olmadan önce olduysa onError duyulmaz.
  useEffect(() => {
    const el = ref.current
    if (el?.complete && el.currentSrc && el.naturalWidth === 0) setFailed(true)
  }, [])
  const own = failed && image.src !== HOME_IMAGE_FILES[place]
  return (
    <CmsImage
      {...rest}
      key={own ? 'own' : 'cms'}
      imgRef={ref}
      src={own ? HOME_IMAGE_FILES[place] : image.src}
      position={own ? undefined : image.position}
      alt={alt}
      onError={() => setFailed(true)}
    />
  )
}
