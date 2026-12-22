import Image from 'next/image'

/**
 * /hakkimizda "Bizi denedin mi?" telefonu (12-21): canlı sitenin gerçek telefon ekranları (390×844, @2x).
 * Akış: ana sayfa → "Tekne ara"ya dokunuş → İstanbul listesi kayar → bir karta dokunuş → ilan sayfası kayar,
 * 18 sn'lik döngü. Yalnız CSS (ahoy-about.css, sh-ab-ui-); hareket azaltılmışsa ana sayfa ekranı durur.
 * Ekranlar _local-stack/ui-capture.mjs ile yeniden alınır; çekimde gerçek kaptan ilanları, sayı satırı ve
 * örnek ilan uyarı kutusu gizlenir ("Örnek ilan" etiketleri kalır). Dokunuş yerleri o çekimin ölçüleridir.
 */

const SCREENS = [
  { key: 'home', src: '/pages/hakkimizda/ui-anasayfa-2.webp', h: 1298 },
  { key: 'list', src: '/pages/hakkimizda/ui-liste.webp', h: 2308 },
  { key: 'listing', src: '/pages/hakkimizda/ui-ilan.webp', h: 2308 },
] as const

export default function AboutPhoneDemo() {
  return (
    <div
      className="sh-ab-phone"
      role="img"
      aria-label="AhoyBoat telefonda: ana sayfada tekne aranıyor, İstanbul’daki tekneler listeleniyor ve bir teknenin ilan sayfası açılıyor"
    >
      <div className="sh-ab-phone-screen" aria-hidden="true">
        {SCREENS.map(s => (
          <div key={s.key} className={`sh-ab-ui sh-ab-ui--${s.key}`}>
            <div className="sh-ab-ui-view">
              <Image className="sh-ab-ui-page" src={s.src} alt="" width={600} height={s.h} sizes="280px" />
              {s.key !== 'home' && (
                // üst menü sitede yapışkan: aynı resmin ilk 64 px'i kayan sayfanın üstünde sabit durur
                <div className="sh-ab-ui-nav">
                  <Image src={s.src} alt="" width={600} height={s.h} sizes="280px" />
                </div>
              )}
            </div>
          </div>
        ))}
        <span className="sh-ab-ui-tap sh-ab-ui-tap--search" />
        <span className="sh-ab-ui-tap sh-ab-ui-tap--card" />
        <span className="sh-ab-ui-island" />
      </div>
    </div>
  )
}
