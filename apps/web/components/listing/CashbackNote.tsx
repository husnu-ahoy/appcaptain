import Image from 'next/image'
import { useTranslations } from 'next-intl'
import Link from '@/i18n/Link'

/**
 * İlan sayfası: rezervasyon kutusunun altındaki ayrı cashback kartı (2026-12-21, sahibin isteği).
 * Solda logo kuruluşunda "ahoy! cashback" ("ahoy! güvende" ile aynı mantık: kitin pill'i + lacivert kelime),
 * sağda kısa vaat. Kartın tamamı /cashback sayfasına gider. Örnek ilanlarda gösterilmez (rezervasyon yok).
 */
export default function CashbackNote() {
  const t = useTranslations('listing')
  return (
    <Link href="/cashback" className="sh-ld-cb">
      <span className="sh-ld-cb-mark" aria-hidden="true">
        <Image className="sh-ld-cb-pill" src="/brand/ahoy-mark.png" alt="" width={1244} height={547} sizes="80px" />
        <span className="sh-ld-cb-word">cashback</span>
      </span>
      <span className="sh-ld-cb-text">{t.rich('cashback', { b: text => <b>{text}</b> })}</span>
    </Link>
  )
}
