'use client'

import { usePathname as useNextPathname, useRouter as useNextRouter } from 'next/navigation'
import { useLocale } from 'next-intl'
import { useMemo } from 'react'
import { internalPath, localizePath } from './routes'

/** next/navigation yerine: Türkçe yazılan adres aktif dilin adresine çevrilerek gidilir. */
export function useRouter() {
  const router = useNextRouter()
  const locale = useLocale()
  return useMemo(
    () => ({
      ...router,
      push: (href: string, options?: Parameters<typeof router.push>[1]) => router.push(localizePath(href, locale), options),
      replace: (href: string, options?: Parameters<typeof router.replace>[1]) => router.replace(localizePath(href, locale), options),
    }),
    [router, locale],
  )
}

/** Sayfanın Türkçe (kod içi) yolu; dil öneki ve İngilizce adres karşılaştırmaları bozmaz. */
export function usePathname(): string {
  return internalPath(useNextPathname() ?? '/')
}
