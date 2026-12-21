import { Logo } from '@/components/home/Logo'
import {
  CalendarDays,
  Catamaran,
  CircleCheck,
  Gulet,
  MeetingPin,
  Sailboat,
  Speedboat,
  Yacht,
  type AhoyIcon,
} from '@/components/icons/ahoyIcons'

/**
 * /hakkimizda "Bizi denedin mi?" bölümündeki telefon (12-21, sahibin gönderdiği referansın düzeninde, kendi
 * çizimlerimizle): arama ekranı → "Ara"ya dokunuş → kayan sonuç listesi, 14 sn'lik döngü. Yalnız CSS
 * (ahoy-about.css, sh-ab-ps-); hareket azaltılmışsa arama ekranı durur. Tekne adları örnektir; sayı, puan
 * ya da yorum sayısı gösterilmez.
 */

const BOATS: { name: string; type: string; icon: AhoyIcon }[] = [
  { name: 'Poyraz', type: 'Motoryat', icon: Yacht },
  { name: 'Karayel', type: 'Gulet', icon: Gulet },
  { name: 'Mehtap', type: 'Yelkenli', icon: Sailboat },
  { name: 'Lodos', type: 'Sürat teknesi', icon: Speedboat },
  { name: 'Yakamoz', type: 'Katamaran', icon: Catamaran },
  { name: 'Gündoğusu', type: 'Motoryat', icon: Yacht },
]

function Field({ label, value, icon: Icon, check = false }: { label: string; value: string; icon: AhoyIcon; check?: boolean }) {
  return (
    <span className="sh-ab-ps-field">
      <span className="sh-ab-ps-label">{label}</span>
      <span className="sh-ab-ps-input">
        <Icon size={16} />
        <span>{value}</span>
        {check && <CircleCheck className="sh-ab-ps-check" size={15} />}
      </span>
    </span>
  )
}

export default function AboutPhoneDemo() {
  return (
    <div className="sh-ab-phone" role="img" aria-label="AhoyBoat telefonda: Bebek'ten tekne araması ve sonuç listesi">
      <div className="sh-ab-phone-screen">
        <div className="sh-ab-ps sh-ab-ps--search">
          <Logo className="sh-ab-ps-logo" />
          <p className="sh-ab-ps-title">
            Tekneni bul,
            <br />
            denize açıl
          </p>
          <div className="sh-ab-ps-form">
            <Field label="Nereye" value="Bebek, İstanbul" icon={MeetingPin} />
            <Field label="Ne zaman" value="Herhangi bir tarih" icon={CalendarDays} />
            <Field label="Tekne tipi" value="Tüm tekneler" icon={Yacht} check />
            <span className="sh-ab-ps-go">
              Ara
              <span className="sh-ab-ps-tap" />
            </span>
          </div>
        </div>

        <div className="sh-ab-ps sh-ab-ps--results">
          <Logo className="sh-ab-ps-logo" />
          <p className="sh-ab-ps-title">Bebek’ten kalkan tekneler</p>
          <div className="sh-ab-ps-list">
            <ul className="sh-ab-ps-track">
              {BOATS.map(({ name, type, icon: Icon }) => (
                <li key={name}>
                  <span className="sh-ab-ps-thumb">
                    <Icon size={44} />
                  </span>
                  <span className="sh-ab-ps-meta">
                    <b>{name}</b>
                    <small>{type}</small>
                    <span className="sh-ab-ps-btn">İncele</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
