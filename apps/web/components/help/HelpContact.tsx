import Link from '@/i18n/Link'
import { useTranslations } from 'next-intl'
import { SUPPORT_PHONE, SUPPORT_WHATSAPP } from '@/lib/contact'

/** "Aradığını bulamadın mı?" kutusu: WhatsApp, telefon ve iletişim formu. */
export default function HelpContact() {
  const t = useTranslations('help')
  return (
    <aside className="sh-hp-contact" aria-labelledby="hp-contact">
      <h2 id="hp-contact">{t('couldntFindWhatWere')}</h2>
      <p>{t('writeOurTeamLet')}</p>
      <a href={SUPPORT_WHATSAPP.href} target="_blank" rel="noopener noreferrer" className="sh-btn sh-btn--navy">{t('writeWhatsapp')}</a>
      <Link href="/iletisim" className="sh-btn sh-btn--white">{t('allWaysContactUs')}</Link>
      <p className="sh-hp-phone">
        {t.rich('call', { display: SUPPORT_PHONE.display, a: c => <a href={SUPPORT_PHONE.href}>{c}</a> })}
      </p>
    </aside>
  )
}
