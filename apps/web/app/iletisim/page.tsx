import type { Metadata } from 'next'
import Link from 'next/link'
import { BadgePercent, CalendarCheck, ChevronRight, Gift, Headset, Mail, MessageCircle, Ship, ShieldCheck, type LucideIcon } from 'lucide-react'
import ContactForm from '@/components/contact/ContactForm'
import { CAPTAIN_APP_URL } from '@/lib/siteLinks'
import { SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_WHATSAPP } from '@/lib/contact'

export const metadata: Metadata = {
  title: 'İletişim — Ahoy Boat',
  description: 'Ahoy Boat destek ekibine telefon, WhatsApp ya da e-postayla ulaş; rezervasyon, ödeme ve tekne sorularında yardımcı olalım.',
  alternates: { canonical: '/iletisim' },
}

const CHANNELS: { icon: LucideIcon; title: string; text: string; value: string; href: string; external?: boolean }[] = [
  { icon: Headset, title: 'Çağrı merkezi', text: 'Rezervasyon ve ödeme sorularında en hızlı yol.', value: SUPPORT_PHONE.display, href: SUPPORT_PHONE.href },
  { icon: MessageCircle, title: 'WhatsApp', text: 'Yazışarak ilerlemek istersen; fotoğraf ve belge de gönderebilirsin.', value: SUPPORT_WHATSAPP.display, href: SUPPORT_WHATSAPP.href, external: true },
  { icon: Mail, title: 'E-posta', text: 'Ayrıntılı konular ve yazılı kayıt istediğin durumlar için.', value: SUPPORT_EMAIL, href: `mailto:${SUPPORT_EMAIL}` },
]

const TOPICS: { icon: LucideIcon; title: string; text: string; href: string; external?: boolean }[] = [
  { icon: CalendarCheck, title: 'Rezervasyonlarım', text: 'Taleplerinin durumu, tarih ve kişi sayısı değişiklikleri.', href: '/rezervasyonlarim' },
  { icon: BadgePercent, title: 'Cashback programı', text: 'Oranlar, ne zaman tanımlandığı ve nasıl kullanıldığı.', href: '/cashback' },
  { icon: Gift, title: 'Hediye kartı', text: 'Tutarlar, talep süreci ve kart kodunun iletilmesi.', href: '/hediye-karti' },
  { icon: Ship, title: 'Teknemi listelemek istiyorum', text: 'Kaptan paneli, ilan oluşturma ve onay süreci.', href: CAPTAIN_APP_URL, external: true },
  { icon: ShieldCheck, title: 'Gizlilik ve KVKK', text: 'Verilerinin nasıl işlendiği ve hakların.', href: '/gizlilik' },
]

export default function IletisimPage() {
  return (
    <div className="sh-ct">
      <section className="sh-ct-top" aria-labelledby="ct-title">
        <div className="sh-ct-col">
          <h1 id="ct-title">Merhaba, nasıl yardımcı olabiliriz?</h1>
          <p>Rezervasyon, ödeme, tekne ya da başka bir konu: aşağıdaki kanallardan birini seç ya da bize yaz.</p>
        </div>
      </section>

      <section className="sh-ct-channels" aria-label="İletişim kanalları">
        <ul className="sh-ct-col">
          {CHANNELS.map(({ icon: Icon, title, text, value, href, external }) => (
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
            <h2 id="ct-write">Bize yaz</h2>
            <p>Mesajın destek ekibimize bir talep olarak düşer; e-postanla sana döneriz.</p>
            <ul className="sh-ct-tips">
              <li>Rezervasyonla ilgiliyse tekne adı ve tarih</li>
              <li>Ödemeyle ilgiliyse işlem tarihi ve tutar</li>
              <li>Kaptansan ilanının adı</li>
            </ul>
          </div>
          <div className="sh-ct-write-form">
            <ContactForm />
          </div>
        </div>
      </section>

      <section className="sh-ct-topics" aria-labelledby="ct-topics">
        <div className="sh-ct-col">
          <h2 id="ct-topics">Sık ziyaret edilen konular</h2>
          <ul className="sh-ct-topic-grid">
            {TOPICS.map(({ icon: Icon, title, text, href, external }) => (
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
          <p className="sh-ct-emergency">Denizde acil bir durumda önce <b>112</b>’yi ara; sonra bize haber ver.</p>
        </div>
      </section>
    </div>
  )
}
