import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { type LocaleProps } from '@/i18n/config'
import type { Translate } from '@/i18n/messages'
import { localizePath } from '@/i18n/routes'
import { languageAlternates } from '@/i18n/seo'
import { Gift, Sailboat, Sun } from 'lucide-react'
import PageMessages from '@/i18n/PageMessages'
import GiftCardForm from '@/components/gift/GiftCardForm'
import GiftFaq from '@/components/gift/GiftFaq'
import { GiftHeroArtLeft, GiftHeroArtRight } from '@/components/gift/GiftHeroArt'

export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'giftCard' })
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: { canonical: localizePath('/hediye-karti', locale), languages: languageAlternates('/hediye-karti') },
  }
}

const benefits = (t: Translate<'giftCard'>) => [
  {
    icon: Sailboat,
    title: t('benefits.boatExperience.title'),
    text: t('benefits.boatExperience.text'),
  },
  {
    icon: Gift,
    title: t('benefits.personalMessage.title'),
    text: t('benefits.personalMessage.text'),
  },
  {
    icon: Sun,
    title: t('benefits.recipientChoosesDate.title'),
    text: t('benefits.recipientChoosesDate.text'),
  },
]

const faq = (t: Translate<'giftCard'>) => [
  {
    q: t('faq.howDoIPay.q'),
    a: t('faq.howDoIPay.a'),
  },
  {
    q: t('faq.whoReceivesCardCode.q'),
    a: t('faq.whoReceivesCardCode.a'),
  },
  {
    q: t('faq.whichAmountsCanI.q'),
    a: t('faq.whichAmountsCanI.a'),
  },
  {
    q: t('faq.doIHaveChoose.q'),
    a: t('faq.doIHaveChoose.a'),
  },
  {
    q: t('faq.howDoIUse.q'),
    a: t('faq.howDoIUse.a'),
  },
]

export default async function GiftCardPage({ params }: LocaleProps) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('giftCard')
  return (
    <div className="sh-gc">
      <section className="sh-gc-hero" aria-labelledby="gc-title">
        <GiftHeroArtLeft />
        <GiftHeroArtRight />
        <div className="sh-gc-hero-copy">
          <h1 id="gc-title">{t('giveAhoyboatGiftCard')}</h1>
          <p>{t('givePeopleLoveSome')}</p>
        </div>
      </section>

      <section className="sh-gc-main" aria-label={t('giftCardRequest')}>
        <div className="sh-gc-col">
          <PageMessages locale={locale} names={['giftCard', 'phone']}>
            <GiftCardForm />
          </PageMessages>
        </div>
      </section>

      <section className="sh-gc-why" aria-labelledby="gc-why">
        <div className="sh-gc-col sh-gc-col--wide">
          <h2 id="gc-why">{t('thoughtfulGiftFewSteps')}</h2>
          <ul className="sh-gc-benefits">
            {benefits(t).map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Icon size={56} strokeWidth={1.4} aria-hidden="true" />
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="sh-gc-faq" aria-labelledby="gc-faq">
        <div className="sh-gc-col">
          <h2 id="gc-faq">{t('doHaveQuestion')}</h2>
          <GiftFaq items={faq(t)} />
        </div>
      </section>
    </div>
  )
}
