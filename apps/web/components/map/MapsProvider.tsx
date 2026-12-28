'use client'

import { useLocale } from 'next-intl'
import type { ReactNode } from 'react'
import { APIProvider } from '@vis.gl/react-google-maps'
import { GOOGLE_MAPS_API_KEY } from '@/lib/googleMaps'

/** True when a Google Maps key is configured; without it maps and place search stay off. */
export const hasGoogleMaps = GOOGLE_MAPS_API_KEY !== ''

/**
 * One Google Maps loader for everything below it (map, markers, place search).
 * Loading the script is free; Google bills map loads and place searches.
 */
export default function MapsProvider({ children }: { children: ReactNode }) {
  const locale = useLocale()
  if (!hasGoogleMaps) return <>{children}</>
  return (
    <APIProvider apiKey={GOOGLE_MAPS_API_KEY} language={locale} region="TR">
      {children}
    </APIProvider>
  )
}
