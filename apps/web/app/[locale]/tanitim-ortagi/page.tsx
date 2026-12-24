import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { type LocaleProps } from '@/i18n/config'
import type { Translate } from '@/i18n/messages'
import { localizePath } from '@/i18n/routes'
import { languageAlternates } from '@/i18n/seo'
import Image from 'next/image'
import Link from '@/i18n/Link'
import ListingFaq from '@/components/listing/ListingFaq'
import PageMessages from '@/i18n/PageMessages'
import AffiliateForm from '@/components/partner/AffiliateForm'
import { AudienceArt, StepFlag } from '@/components/partner/PartnerArt'

export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'affiliate' })
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: { canonical: localizePath('/tanitim-ortagi', locale), languages: languageAlternates('/tanitim-ortagi') },
  }
}

/**
 * /tanitim-ortagi (12-23): solda tam boy fotoğraf, sağda kayıt formu; alt bilgideki bağlantı doğrudan forma açılır.
 * Oran, ödeme günü ve takip yöntemi belirlenmediği için sayı verilmez; "koşulları e-postayla iletiriz" denir.
 */
const audience = (t: Translate<'affiliate'>) => [
  { kind: 'uretici', title: t('audience.contentCreators.title'), text: t('audience.contentCreators.text') },
  { kind: 'blog', title: t('audience.blogsWebsites.title'), text: t('audience.blogsWebsites.text') },
  { kind: 'sirket', title: t('audience.companies.title'), text: t('audience.companies.text') },
] as const

const steps = (t: Translate<'affiliate'>) => [
  { title: t('steps.signUp.title'), text: t('steps.signUp.text') },
  { title: t('steps.letUsTalkAbout.title'), text: t('steps.letUsTalkAbout.text') },
  { title: t('steps.tellOwnWords.title'), text: t('steps.tellOwnWords.text') },
  { title: t('steps.letUsEarnTogether.title'), text: t('steps.letUsEarnTogether.text') },
]

const share = (t: Translate<'affiliate'>) => [
  { img: '/home/loc-bebek.webp', title: [t('share.afternoon.title1'), t('share.afternoon.title2')], cta: t('share.afternoon.cta'), href: '/tekne-kiralama' },
  { img: '/home/promo-deneyim-kutlama.webp', title: [t('share.new.title1'), t('share.new.title2')], cta: t('share.new.cta'), href: '/deneyimler' },
  { img: '/home/promo-gocek-koylar.webp', title: [t('share.newRoute.title1'), t('share.newRoute.title2')], cta: t('share.newRoute.cta'), href: '/rotalar' },
]

const faq = (t: Translate<'affiliate'>) => [
  { q: t('faq.whoCanBecomeAffiliate.q'), a: t('faq.whoCanBecomeAffiliate.a') },
  { q: t('faq.howMuchDoI.q'), a: t('faq.howMuchDoI.a') },
  { q: t('faq.doICommitAnything.q'), a: t('faq.doICommitAnything.a') },
  { q: t('faq.doIHaveSay.q'), a: t('faq.doIHaveSay.a') },
]

export default async function AffiliatePage({ params }: LocaleProps) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('affiliate')
  return (
    <div className="sh-home sh-to sh-af">
      <section className="sh-af-hero" aria-labelledby="af-title">
        <div className="sh-af-panel">
          {/* Fotoğraf: Göcek koyları, Unsplash (uB1FrFKCZdY; gövdedeki firma adı rötuşla çıkarıldı) — Unsplash Lisansı */}
          <Image src="/pages/ortaklar/gocek-yelkenli.webp" alt="" fill priority sizes="(max-width: 860px) 100vw, 75vw" />
          <div>
            <h1 className="sh-to-title" id="af-title">
              {t.rich('shareSeaLetUs', { b: c => <b>{c}</b> })}
            </h1>
            <p className="sh-to-lede">{t('introduceAhoyboatFollowersReaders')}</p>
          </div>
        </div>
        <div className="sh-af-side" id="kayit">
          <PageMessages locale={locale} names={['affiliate']}>
            <AffiliateForm />
          </PageMessages>
        </div>
      </section>

      <div className="sh-container sh-af-who">
        <h2 className="sh-to-h2 sh-to-h2--mid">
          {t.rich('ifHaveAudienceThat', { b: c => <b>{c}</b> })}
        </h2>
        <ul>
          {audience(t).map(a => (
            <li key={a.kind}>
              <AudienceArt kind={a.kind} />
              <h3>{a.title}</h3>
              <p>{a.text}</p>
            </li>
          ))}
        </ul>
      </div>

      <div className="sh-container sh-to-steps">
        <h2 className="sh-to-h2 sh-to-h2--mid">
          {t.rich('howDoWeWork', { b: c => <b>{c}</b> })}
        </h2>
        <ol>
          {steps(t).map((s, i) => (
            <li key={s.title}>
              <StepFlag n={i + 1} last={i === steps(t).length - 1} />
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </div>

      <div className="sh-af-share">
        <div className="sh-container">
          <h2 className="sh-to-h2">
            {t.rich('therePlentyShare', { b: c => <b>{c}</b> })}
          </h2>
        </div>
        <div className="sh-container sh-promos">
          {share(t).map(p => (
            <div key={p.cta} className="sh-promo">
              <Image src={p.img} alt="" fill sizes="(max-width: 860px) 84vw, 405px" />
              <p className="sh-promo-title">
                {p.title[0]}
                <br />
                {p.title[1]}
              </p>
              <Link href={p.href} className="sh-btn sh-btn--white">
                {p.cta}
              </Link>
            </div>
          ))}
        </div>
      </div>

      <div className="sh-container sh-to-faq">
        <ListingFaq items={faq(t)} />
      </div>

      <div className="sh-container sh-to-end">
        <div className="sh-deal">
          <div className="sh-deal-text">
            <h2 className="sh-deal-title">{t('takeStorySea')}</h2>
            <p className="sh-deal-sub">{t('signingUpFreeTell')}</p>
          </div>
          <a href="#kayit" className="sh-btn sh-btn--white">
            {t('signUp')}
          </a>
        </div>
      </div>
    </div>
  )
}
