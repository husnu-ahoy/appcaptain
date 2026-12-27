import type { Metadata } from "next";
import Link from "next/link";
import { LegalTitle, Section } from "../components";

export const metadata: Metadata = { title: "Çerez Politikası — AhoyBoat Partner" };

const ROWS: Array<[string, string, string, string]> = [
  [
    "gyb_refresh",
    "Zorunlu",
    "Oturumunuzu açık tutma",
    "Tarayıcı kapanana kadar; “Beni hatırla” seçilirse oturum süresince",
  ],
  ["Google / Apple ile giriş kaydı", "Zorunlu", "Google ya da Apple ile girişin tamamlanması", "Sekme kapanana kadar"],
  [
    "ahoy-captain-last-activity",
    "Zorunlu",
    "Uzun süre işlem yapılmadığında oturumu kapatma",
    "Siz silene kadar",
  ],
  ["gyb-locale", "İşlevsel", "Dil tercihi", "Siz silene kadar"],
  [
    "ahoy_calendar_promo_closed",
    "İşlevsel",
    "Kapattığınız takvim duyurusunu yeniden göstermeme",
    "Siz silene kadar",
  ],
];

export default function CookiesPage() {
  return (
    <article>
      <LegalTitle title="Çerez Politikası" />

      <Section title="Çerez Nedir?">
        <p>
          Çerezler, ziyaret ettiğiniz web sitesi tarafından tarayıcınıza yerleştirilen küçük metin
          dosyalarıdır. Oturum bilgilerinizi hatırlamak, tercihlerinizi kaydetmek ve platformun
          doğru çalışmasını sağlamak amacıyla kullanılır.
        </p>
      </Section>

      <Section title="Kullandığımız Çerezler">
        <p>
          Kaptan sitesi yalnızca çalışması için gereken bir çerez ve tarayıcınızda saklanan birkaç
          küçük kayıt kullanır. Analitik, reklam veya pazarlama çerezi kullanmıyoruz.
        </p>
        <div className="cp-table-wrap">
          <table className="cp-table">
            <thead>
              <tr>
                <th>Ad</th>
                <th>Tür</th>
                <th>Amaç</th>
                <th>Süre</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map(([name, type, purpose, duration]) => (
                <tr key={name}>
                  <td className="cp-legal-code">{name}</td>
                  <td>{type}</td>
                  <td>{purpose}</td>
                  <td>{duration}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="cp-cards">
            {ROWS.map(([name, type, purpose, duration]) => (
              <li key={name} className="cp-card">
                <p className="cp-legal-card-title cp-legal-code">{name}</p>
                <dl className="cp-legal-dl">
                  <div>
                    <dt>Tür</dt>
                    <dd>{type}</dd>
                  </div>
                  <div>
                    <dt>Amaç</dt>
                    <dd>{purpose}</dd>
                  </div>
                  <div>
                    <dt>Süre</dt>
                    <dd>{duration}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </div>
      </Section>

      <Section title="Çerez Yönetimi">
        <p>
          Tarayıcı ayarlarınızdan çerezleri devre dışı bırakabilirsiniz. Ancak zorunlu çerezlerin
          kapatılması durumunda platform işlevleri kısmen veya tamamen çalışmayabilir.
        </p>
        <p>Tarayıcı bazlı çerez ayarları:</p>
        <ul>
          <li>
            <a
              href="https://support.google.com/chrome/answer/95647"
              target="_blank"
              rel="noopener noreferrer"
            >
              Google Chrome
            </a>
          </li>
          <li>
            <a
              href="https://support.mozilla.org/tr/kb/cerezleri-etkinlestirme-ve-devre-disi-birakma"
              target="_blank"
              rel="noopener noreferrer"
            >
              Mozilla Firefox
            </a>
          </li>
          <li>
            <a
              href="https://support.apple.com/tr-tr/guide/safari/sfri11471/mac"
              target="_blank"
              rel="noopener noreferrer"
            >
              Safari
            </a>
          </li>
        </ul>
      </Section>

      <Section title="İletişim">
        <p>
          Çerez uygulamalarımız hakkında sorularınız için:{" "}
          <Link href="mailto:husnu@ahoyboat.com">husnu@ahoyboat.com</Link>
        </p>
      </Section>
    </article>
  );
}
