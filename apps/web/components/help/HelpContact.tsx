import Link from 'next/link'
import { SUPPORT_PHONE, SUPPORT_WHATSAPP } from '@/lib/contact'

/** "Aradığını bulamadın mı?" kutusu: WhatsApp, telefon ve iletişim formu. */
export default function HelpContact() {
  return (
    <aside className="sh-hp-contact" aria-labelledby="hp-contact">
      <h2 id="hp-contact">Aradığını bulamadın mı?</h2>
      <p>Ekibimize yaz, birlikte çözelim.</p>
      <a href={SUPPORT_WHATSAPP.href} target="_blank" rel="noopener noreferrer" className="sh-btn sh-btn--navy">WhatsApp’tan yaz</a>
      <Link href="/iletisim" className="sh-btn sh-btn--white">Tüm iletişim yolları</Link>
      <p className="sh-hp-phone">
        ya da ara: <a href={SUPPORT_PHONE.href}>{SUPPORT_PHONE.display}</a>
      </p>
    </aside>
  )
}
