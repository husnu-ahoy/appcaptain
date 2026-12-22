'use client'

import { HomeImage, useHomeImage } from './HomeImages'

/** Cashback kartındaki tekne: kutusu görselin kendi oranında; tarifi Sanity'deki görselle birlikte gelir. */
export default function CashbackBoat() {
  const { width = 2640, height = 1132, alt = '' } = useHomeImage()('cashback')
  return (
    <HomeImage
      place="cashback"
      className="sh-cash-yacht"
      alt={alt}
      width={width}
      height={height}
      sizes="(max-width: 860px) 100vw, (max-width: 1199px) 50vw, 780px"
    />
  )
}
