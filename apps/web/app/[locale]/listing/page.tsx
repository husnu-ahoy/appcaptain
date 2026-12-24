import { redirect } from 'next/navigation'
import type { Locale } from '@/i18n/config'
import { localizePath } from '@/i18n/routes'

export default async function ListingIndexPage({ params }: { params: Promise<{ locale: Locale }> }) {
  redirect(localizePath('/tekne-kiralama', (await params).locale))
}
