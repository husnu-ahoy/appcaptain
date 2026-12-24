import Image from 'next/image'
import { useTranslations } from 'next-intl'
import Link from '@/i18n/Link'

/**
 * "ahoy! güvende" kutusu — deneyim sayfasındaki güvence bilgisi.
 * Ad, logonun kuruluşunu izler: marka kitinin "ahoy!" pill'i + logodaki lacivertle tek kelime
 * ("ahoy! boat" → "ahoy! güvende"). Vaatler önceki metinle aynı; yeni vaat eklenmedi.
 */
export default function AhoyGuarantee({ className }: { className?: string }) {
  const t = useTranslations('experience.guarantee')
  return (
    <div className={className ? `sh-ag ${className}` : 'sh-ag'}>
      <p className="sh-ag-mark" aria-label={t('label')}>
        <Image
          className="sh-ag-pill"
          src="/brand/ahoy-mark.png"
          alt=""
          width={1244}
          height={547}
          sizes="140px"
        />
        <span className="sh-ag-word" aria-hidden="true">
          {t('word')}
        </span>
      </p>
      <div className="sh-ag-body">
        <p className="sh-ag-title">{t('title')}</p>
        <p className="sh-ag-text">
          {t.rich('text', { a: text => <Link href="/neden-ahoy">{text}</Link> })}
        </p>
      </div>
    </div>
  )
}
