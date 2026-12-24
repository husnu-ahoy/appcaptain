import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { type LocaleProps } from '@/i18n/config'
import type { Translate } from '@/i18n/messages'
import { localizePath } from '@/i18n/routes'
import { languageAlternates } from '@/i18n/seo'
import Link from '@/i18n/Link'
import { BadgePercent, CalendarCheck, ChevronRight, Gift, Headset, Mail, MessageCircle, Ship, ShieldCheck, type LucideIcon } from 'lucide-react'
import PageMessages from '@/i18n/PageMessages'
import ContactForm from '@/components/contact/ContactForm'
import { CAPTAIN_APP_URL } from '@/lib/siteLinks'
import { SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_WHATSAPP } from '@/lib/contact'

export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'contact' })
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: { canonical: localizePath('/iletisim', locale), languages: languageAlternates('/iletisim') },
  }
}

const channels = (t: Translate<'contact'>): { icon: LucideIcon; title: string; text: string; value: string; href: string; external?: boolean }[] => [
  { icon: Headset, title: t('channels.callCentre.title'), text: t('channels.callCentre.text'), value: SUPPORT_PHONE.display, href: SUPPORT_PHONE.href },
  { icon: MessageCircle, title: 'WhatsApp', text: t('channels.ifPreferWriteCan.text'), value: SUPPORT_WHATSAPP.display, href: SUPPORT_WHATSAPP.href, external: true },
  { icon: Mail, title: t('channels.email.title'), text: t('channels.email.text'), value: SUPPORT_EMAIL, href: `mailto:${SUPPORT_EMAIL}` },
]

const topics = (t: Translate<'contact'>): { icon: LucideIcon; title: string; text: string; href: string; external?: boolean }[] => [
  { icon: CalendarCheck, title: t('topics.myBookings.title'), text: t('topics.myBookings.text'), href: '/rezervasyonlarim' },
  { icon: BadgePercent, title: t('topics.cashbackProgramme.title'), text: t('topics.cashbackProgramme.text'), href: '/cashback' },
  { icon: Gift, title: t('topics.giftCard.title'), text: t('topics.giftCard.text'), href: '/hediye-karti' },
  { icon: Ship, title: t('topics.iWantListMy.title'), text: t('topics.iWantListMy.text'), href: CAPTAIN_APP_URL, external: true },
  { icon: ShieldCheck, title: t('topics.privacyDataProtection.title'), text: t('topics.privacyDataProtection.text'), href: '/gizlilik' },
]

export default async function IletisimPage({ params }: LocaleProps) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('contact')
  return (
    <div className="sh-ct">
      <section className="sh-ct-top" aria-labelledby="ct-title">
        <div className="sh-ct-col">
          <h1 id="ct-title">{t('helloHowCanWe')}</h1>
          <p>{t('bookingPaymentBoatExperience')}</p>
        </div>
      </section>

      <section className="sh-ct-channels" aria-label={t('contactChannels')}>
        <ul className="sh-ct-col">
          {channels(t).map(({ icon: Icon, title, text, value, href, external }) => (
            <li key={title}>
              <a href={href} className="sh-ct-channel" {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                <span className="sh-ct-channel-ico" aria-hidden="true">
                  <Icon size={22} strokeWidth={1.8} />
                </span>
                <span className="sh-ct-channel-body">
                  <b>{title}</b>
                  <span>{text}</span>
                  <em>{value}</em>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="sh-ct-write" aria-labelledby="ct-write">
        <div className="sh-ct-col sh-ct-write-grid">
          <div className="sh-ct-write-copy">
            <h2 id="ct-write">{t('writeUs')}</h2>
            <p>{t('messageReachesOurSupport')}</p>
            <ul className="sh-ct-tips">
              <li>{t('ifAboutBookingBoat')}</li>
              <li>{t('ifAboutPaymentTransaction')}</li>
              <li>{t('ifCaptainNameListing')}</li>
            </ul>
          </div>
          <div className="sh-ct-write-form">
            <PageMessages locale={locale} names={['contact', 'phone']}>
              <ContactForm />
            </PageMessages>
          </div>
        </div>
      </section>

      <section className="sh-ct-topics" aria-labelledby="ct-topics">
        <div className="sh-ct-col">
          <h2 id="ct-topics">{t('frequentlyVisitedTopics')}</h2>
          <ul className="sh-ct-topic-grid">
            {topics(t).map(({ icon: Icon, title, text, href, external }) => (
              <li key={title}>
                {external ? (
                  <a href={href} className="sh-ct-topic" target="_blank" rel="noopener noreferrer">
                    <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
                    <span>
                      <b>{title}</b>
                      <span>{text}</span>
                    </span>
                    <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
                  </a>
                ) : (
                  <Link href={href} className="sh-ct-topic">
                    <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
                    <span>
                      <b>{title}</b>
                      <span>{text}</span>
                    </span>
                    <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
                  </Link>
                )}
              </li>
            ))}
          </ul>
          <p className="sh-ct-emergency">{t.rich('emergencySeaCall112', { b: c => <b>{c}</b> })}</p>
        </div>
      </section>
    </div>
  )
}
