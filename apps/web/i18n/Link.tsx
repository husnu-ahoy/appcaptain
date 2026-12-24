'use client'

import NextLink from 'next/link'
import { useLocale } from 'next-intl'
import { forwardRef, type ComponentPropsWithoutRef } from 'react'
import type { Locale } from './config'
import { localizePath } from './routes'

type Props = ComponentPropsWithoutRef<typeof NextLink> & {
  /** Bağlantı başka bir dildeki sayfaya gidiyorsa o dil (ör. yazının Türkçesi). */
  language?: Locale
}

/** next/link yerine kullanılır: adres Türkçe yazılır, aktif dilin adresine çevrilir. */
const Link = forwardRef<HTMLAnchorElement, Props>(function Link({ href, language, ...rest }, ref) {
  const locale = useLocale()
  return <NextLink ref={ref} href={typeof href === 'string' ? localizePath(href, language ?? locale) : href} {...rest} />
})

export default Link
