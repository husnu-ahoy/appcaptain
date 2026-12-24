import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { type LocaleProps } from '@/i18n/config'
import type { Translate } from '@/i18n/messages'
import { Link2, Sailboat, UserPlus } from 'lucide-react'
import GiftFaq from '@/components/gift/GiftFaq'
import { GiftHeroArtLeft, GiftHeroArtRight } from '@/components/gift/GiftHeroArt'
import PageMessages from '@/i18n/PageMessages'
import InvitePanel from '@/components/invite/InvitePanel'
import DolphinMascot from '@/components/sh/DolphinMascot'

export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'invite' })
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    robots: { index: false, follow: false },
  }
}

const steps = (t: Translate<'invite'>) => [
  { icon: Link2, title: t('steps.sendLink.title'), text: t('steps.sendLink.text') },
  { icon: UserPlus, title: t('steps.friendSignsUp.title'), text: t('steps.friendSignsUp.text') },
  { icon: Sailboat, title: t('steps.chooseWhereMeet.title'), text: t('steps.chooseWhereMeet.text') },
]

const faq = (t: Translate<'invite'>) => [
  {
    q: t('faq.thereRewardInvitingSomeone.q'),
    a: t('faq.thereRewardInvitingSomeone.a'),
  },
  {
    q: t('faq.whereDoesMyInvite.q'),
    a: t('faq.whereDoesMyInvite.a'),
  },
  {
    q: t('faq.canMyFriendUse.q'),
    a: t('faq.canMyFriendUse.a'),
  },
  {
    q: t('faq.canIInviteSomeone.q'),
    a: t('faq.canIInviteSomeone.a'),
  },
]

/** /davet: hediye kartı sayfasıyla aynı düzen (lacivert bant, beyaz zemin, ortalanmış sütun). */
export default async function DavetPage({ params }: LocaleProps) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('invite')
  return (
    <div className="sh-gc sh-iv">
      <section className="sh-gc-hero" aria-labelledby="iv-title">
        <GiftHeroArtLeft />
        <GiftHeroArtRight />
        <div className="sh-gc-hero-copy">
          <h1 id="iv-title">{t('inviteFriendAhoyboat')}</h1>
          <p>{t('letNextGetTogether')}</p>
        </div>
      </section>

      <section className="sh-gc-main" aria-label={t('inviteCodeLink')}>
        <div className="sh-gc-col sh-iv-col">
          <DolphinMascot className="sh-iv-mascot" />
          <PageMessages locale={locale} names={['invite']}>
            <InvitePanel />
          </PageMessages>
        </div>
      </section>

      <section className="sh-gc-why" aria-labelledby="iv-how">
        <div className="sh-gc-col sh-gc-col--wide">
          <h2 id="iv-how">{t('howDoesWork')}</h2>
          <ul className="sh-gc-benefits">
            {steps(t).map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Icon size={56} strokeWidth={1.4} aria-hidden="true" />
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="sh-gc-faq" aria-labelledby="iv-faq">
        <div className="sh-gc-col">
          <h2 id="iv-faq">{t('doHaveQuestion')}</h2>
          <GiftFaq items={faq(t)} />
        </div>
      </section>
    </div>
  )
}
