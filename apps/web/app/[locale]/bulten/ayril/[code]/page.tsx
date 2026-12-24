import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import type { Locale } from '@/i18n/config'
import PageMessages from '@/i18n/PageMessages'
import NewsletterLeave from '@/components/newsletter/NewsletterLeave'

type Props = { params: Promise<{ locale: Locale; code: string }> }

/** Bülten e-postasındaki "Bültenden ayrıl" bağlantısı. Adres kişiye özeldir: aramaya girmez, dışarı gönderilmez. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: 'newsletterLeave' })
  return { title: t('metaTitle'), robots: { index: false, follow: false }, referrer: 'no-referrer' }
}

export default async function NewsletterLeavePage({ params }: Props) {
  const { locale, code } = await params
  setRequestLocale(locale)
  return (
    <PageMessages locale={locale} names={['newsletterLeave']}>
      <NewsletterLeave code={code} />
    </PageMessages>
  )
}
