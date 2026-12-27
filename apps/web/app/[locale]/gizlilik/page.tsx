import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import type { ReactNode } from 'react'
import { INTL_LOCALE, type LocaleProps } from '@/i18n/config'
import Link from '@/i18n/Link'
import { localizePath } from '@/i18n/routes'
import { languageAlternates } from '@/i18n/seo'
import en from '@/messages/privacy/en.json'
import summary from '@/messages/privacy/summary.json'
import tr from '@/messages/privacy/tr.json'

export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'privacy' })
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: { canonical: localizePath('/gizlilik', locale), languages: languageAlternates('/gizlilik') },
  }
}

/** Metnin bir parçası: başlık, paragraf ya da liste. Yazıların içindeki etiketleri `rich` çevirir. */
interface Block {
  id?: string
  h2?: string
  h3?: string
  p?: string
  ul?: string[]
}

const POLICY: Record<'tr' | 'en', { updated: string; title: string; blocks: Block[] }> = { tr, en }

const TAGS: Record<string, (children: ReactNode, key: number) => ReactNode> = {
  strong: (c, k) => <strong key={k}>{c}</strong>,
  em: (c, k) => <em key={k}>{c}</em>,
  ul: (c, k) => <ul key={k}>{c}</ul>,
  li: (c, k) => <li key={k}>{c}</li>,
  br: (_, k) => <br key={k} />,
  mail: (c, k) => <a key={k} href="mailto:husnu@ahoyboat.com">{c}</a>,
  google: (c, k) => <a key={k} href="#google">{c}</a>,
  policy: (c, k) => (
    <a key={k} href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">{c}</a>
  ),
  permissions: (c, k) => (
    <a key={k} href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">{c}</a>
  ),
}

/** "<strong>…</strong>" gibi etiketleri öğeye çevirir; tanınmayan etiket olduğu gibi yazı kalır. */
function rich(text: string): ReactNode[] {
  const out: ReactNode[] = []
  let at = 0
  for (const m of text.matchAll(/<(\w+)>(.*?)<\/\1>/g)) {
    const tag = TAGS[m[1]!]
    if (!tag) continue
    if (m.index > at) out.push(text.slice(at, m.index))
    out.push(tag(rich(m[2]!), m.index))
    at = m.index + m[0].length
  }
  if (at < text.length) out.push(text.slice(at))
  return out
}

const Blocks = ({ blocks }: { blocks: Block[] }) =>
  blocks.map((b, i) => {
    if (b.h2) return <h2 key={i} id={b.id}>{b.h2}</h2>
    if (b.h3) return <h3 key={i}>{b.h3}</h3>
    if (b.ul) return <ul key={i}>{b.ul.map(li => <li key={li}>{rich(li)}</li>)}</ul>
    return <p key={i}>{rich(b.p ?? '')}</p>
  })

/**
 * Gizlilik politikası / KVKK aydınlatma metni. Sitenin gerçekten yaptıklarına göre yazıldı (2026-12-18):
 * Supabase ile hesap, Google ve Apple girişi, rezervasyon talebi, kaptanla mesajlaşma, Resend ile e-posta,
 * Cloudflare Turnstile, Google Haritalar, Anthropic ile Ahoy Asistan, iyzico ile ödeme. Analitik ya da
 * reklam çerezi yok. Yeni bir veri işleme eklenirse bu metin de güncellenmeli.
 * Metin messages/privacy içinde; bağlayıcı olan Türkçesidir. Türkçe sayfanın altında kısa bir İngilizce özet de durur.
 */
export default async function GizlilikPage({ params }: LocaleProps) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('privacy')
  const policy = POLICY[locale]
  const date = new Date(`${policy.updated}T12:00:00Z`).toLocaleDateString(INTL_LOCALE[locale], { day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <div className="sh-home sh-ed">
      <header className="sh-ar-head">
        <div className="sh-container">
          <div className="sh-ar-headtext">
            <h1 className="sh-ar-title">{policy.title}</h1>
            <p className="sh-legal-meta">
              {t('updated', { date })} · {locale === 'tr' ? <a href="#english">{t('otherLanguage')}</a> : t('otherLanguage')}
            </p>
          </div>
        </div>
      </header>

      <section className="sh-sect sh-sect--white sh-ar-sect">
        <div className="sh-container sh-ar-grid sh-ar-grid--solo">
          <article className="sh-ar-body">
            <div className="sh-prose sh-legal">
              <Blocks blocks={policy.blocks} />
              {locale === 'tr' && (
                <>
                  <hr className="sh-legal-hr" />
                  <Blocks blocks={summary} />
                </>
              )}
              <p className="sh-legal-back">
                <Link href="/">{t('backHome')}</Link>
              </p>
            </div>
          </article>
        </div>
      </section>
    </div>
  )
}
