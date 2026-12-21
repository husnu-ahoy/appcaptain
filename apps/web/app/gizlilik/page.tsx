import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Gizlilik Politikası — AhoyBoat',
  description:
    'AhoyBoat’un hangi kişisel verileri hangi amaçla topladığı, kimlerle paylaştığı, ne kadar sakladığı ve KVKK ile GDPR kapsamındaki hakların.',
  alternates: { canonical: '/gizlilik' },
}

const UPDATED = '18 Aralık 2026'
const CONTACT = 'destek@ahoyboat.com'

/**
 * Gizlilik politikası / KVKK aydınlatma metni. Sitenin gerçekten yaptıklarına göre yazıldı (2026-12-18):
 * Supabase ile hesap ve Google girişi, rezervasyon talebi, kaptanla mesajlaşma, Resend ile e-posta,
 * Cloudflare Turnstile, Google Haritalar, Anthropic ile Ahoy Asistan, iyzico ile ödeme. Analitik ya da
 * reklam çerezi yok. Yeni bir veri işleme eklenirse bu metin de güncellenmeli.
 */
export default function GizlilikPage() {
  return (
    <div className="sh-home sh-ed">
      <header className="sh-ar-head">
        <div className="sh-container">
          <div className="sh-ar-headtext">
            <h1 className="sh-ar-title">Gizlilik Politikası</h1>
            <p className="sh-legal-meta">
              Son güncelleme: {UPDATED} · <a href="#english">English summary below</a>
            </p>
          </div>
        </div>
      </header>

      <section className="sh-sect sh-sect--white sh-ar-sect">
        <div className="sh-container sh-ar-grid sh-ar-grid--solo">
          <article className="sh-ar-body">
            <div className="sh-prose sh-legal">
              <p>
                Bu metin, <strong>AhoyBoat</strong> (“biz”) tarafından işletilen www.ahoyboat.com sitesi, Kaptan Paneli ve
                bunlara bağlı hizmetler (birlikte “Platform”) üzerinden kişisel verilerinin nasıl toplandığını, kullanıldığını,
                paylaşıldığını ve korunduğunu açıklar. Aynı zamanda 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamındaki
                aydınlatma metnimizdir ve Avrupa Birliği’nde bulunan kullanıcılar için GDPR’ye göre hazırlanmıştır.
              </p>
              <p>
                AhoyBoat, Türkiye kıyılarında tekne kiralamak ya da deniz deneyimi satın almak isteyen misafirler ile kaptanları ve
                tekne işletmelerini buluşturan bir pazar yeridir. Veri sorumlusu AhoyBoat’tur; bize{' '}
                <a href={`mailto:${CONTACT}`}>{CONTACT}</a> adresinden ulaşabilirsin.
              </p>

              <h2 id="toplanan-veriler">1. Hangi verileri topluyoruz?</h2>
              <p>Yalnızca hizmeti sunmak için gereken verileri topluyoruz. Platformu nasıl kullandığına göre şunlar işlenir:</p>

              <h3>Hesap verileri</h3>
              <ul>
                <li>
                  <strong>E-posta ile kayıt:</strong> ad soyad, e-posta adresi, şifre (yalnızca geri döndürülemez özet olarak saklanır),
                  istersen telefon numarası ve profil fotoğrafı, dil tercihi.
                </li>
                <li>
                  <strong>Google ile giriş:</strong> Google hesabındaki ad soyad, e-posta adresi, profil fotoğrafı ve Google’ın bize
                  verdiği hesap kimliği. Google şifreni hiçbir zaman görmeyiz; takvimine, kişilerine ya da Drive’ına erişmeyiz. Bu
                  bilgiler yalnızca hesabını oluşturmak, seni tanımak ve profilinde adını ile fotoğrafını göstermek için kullanılır
                  (ayrıntı için bkz. <a href="#google">bölüm 8</a>).
                </li>
                <li>
                  <strong>Kaptan ve işletme hesapları:</strong> ek olarak işletme adı, adres, iletişim bilgileri, tekne ve belge
                  bilgileri (ruhsat, sigorta, ehliyet gibi), ödeme yapılabilmesi için banka hesap bilgisi ve kimlik doğrulama (KYC)
                  için yüklenen belgeler.
                </li>
              </ul>

              <h3>Rezervasyon ve mesajlaşma verileri</h3>
              <ul>
                <li>
                  <strong>Rezervasyon talebi:</strong> ad soyad, e-posta, telefon, misafir sayısı, seçtiğin tarih ve saat, tekne ya
                  da deneyim, tercih ettiğin ödeme zamanı ve yöntemi, kaptana yazdığın mesaj.
                </li>
                <li>
                  <strong>Kaptanla mesajlaşma:</strong> Platform üzerinden ya da e-posta yanıtıyla gönderdiğin mesajların içeriği,
                  gönderim zamanı ve varsa ekleri.
                </li>
                <li>
                  <strong>Yorumlar ve değerlendirmeler:</strong> bir rezervasyondan sonra yazdığın puan ve yorum, adınla birlikte
                  ilanda yayımlanır.
                </li>
              </ul>

              <h3>Ödeme verileri</h3>
              <p>
                Ödemeler, AhoyBoat’un sunucularında değil, lisanslı ödeme kuruluşu <strong>iyzico</strong> gibi ödeme hizmeti sağlayıcıları
                üzerinden alınır. Kart numaran bize ulaşmaz ve bizde saklanmaz. Biz yalnızca ödemenin tutarını, para birimini, durumunu
                (bekliyor, ödendi, iade edildi) ve ödeme kuruluşunun işlem numarasını tutarız. Bazı rezervasyonlarda ödeme doğrudan
                kaptana yapılır; bu durumda ödeme bilgisi kaptan ile aranızdadır.
              </p>

              <h3>Diğer iletişimler</h3>
              <ul>
                <li>
                  <strong>Deniz Bülteni ve uygulama haberi:</strong> kaydolduğun e-posta adresi ve kaydolduğun yer. İstediğin an
                  çıkabilirsin.
                </li>
                <li>
                  <strong>Destek talepleri:</strong> bize yazdığın mesajın içeriği, adın ve e-posta adresin.
                </li>
                <li>
                  <strong>AhoyBoat Asistan:</strong> sohbet kutusuna yazdıkların, yanıt üretilmesi için yapay zekâ sağlayıcımız
                  Anthropic’e iletilir. Asistan yalnızca herkese açık ilan bilgilerine bakar; hesap, rezervasyon ya da ödeme
                  bilgilerine erişemez. Sohbet metinleri veritabanımızda saklanmaz. Lütfen asistana kart numarası, TC kimlik numarası
                  gibi hassas bilgiler yazma.
                </li>
              </ul>

              <h3>Otomatik toplanan teknik veriler</h3>
              <ul>
                <li>IP adresi, tarayıcı ve cihaz türü, görüntülenen sayfalar, istek zamanı ve hata kayıtları (sunucu günlükleri).</li>
                <li>
                  Formları botlardan korumak için kullandığımız Cloudflare Turnstile’ın tarayıcı doğrulama verisi. Turnstile sana
                  görsel bulmaca göstermeden çalışır.
                </li>
                <li>
                  Harita ve konum arama özelliklerinde Google Haritalar kullanılır; haritayı görüntülediğinde Google, IP adresini ve
                  görüntülenen bölgeyi işler.
                </li>
              </ul>
              <p>
                <strong>Toplamadığımız veriler:</strong> AhoyBoat, reklam ya da davranışsal analitik için çerez kullanmaz; üçüncü taraf
                reklam ağlarıyla veri paylaşmaz; sosyal medya takip pikseli çalıştırmaz. Kaptan ve işletme hesapları dışında kimlik
                belgesi istemeyiz.
              </p>

              <h2 id="amaclar">2. Verileri ne için kullanıyoruz?</h2>
              <ul>
                <li>Hesabını oluşturmak, kimliğini doğrulamak ve oturumunu açık tutmak.</li>
                <li>Rezervasyon taleplerini ilgili kaptana iletmek, onay, ret ve değişiklikleri sana bildirmek.</li>
                <li>Misafir ile kaptan arasındaki mesajlaşmayı ve e-posta bildirimlerini çalıştırmak.</li>
                <li>Ödemeleri almak, kaptanlara ödeme aktarmak, iade ve cashback işlemlerini yürütmek, fatura düzenlemek.</li>
                <li>Kaptan ve tekne belgelerini incelemek; Platformdaki ilanların güvenilirliğini sağlamak.</li>
                <li>Destek taleplerine yanıt vermek ve anlaşmazlıkları çözmek.</li>
                <li>Dolandırıcılığı, kötüye kullanımı ve bot trafiğini önlemek; güvenlik olaylarını incelemek.</li>
                <li>Açık rızanla bülten ve uygulama haberleri göndermek.</li>
                <li>Yasal yükümlülüklerimizi (vergi, muhasebe, resmi makam talepleri) yerine getirmek.</li>
              </ul>
              <p>Verilerini otomatik karar alma ya da profilleme amacıyla kullanmıyoruz.</p>

              <h2 id="hukuki-dayanak">3. Hukuki dayanaklar</h2>
              <p>
                KVKK m. 5 ve GDPR m. 6 uyarınca verilerini şu dayanaklarla işleriz: <strong>sözleşmenin kurulması ve ifası</strong>
                (hesap, rezervasyon, ödeme, mesajlaşma), <strong>hukuki yükümlülük</strong> (vergi ve muhasebe kayıtları, resmi
                talepler), <strong>meşru menfaat</strong> (güvenlik, dolandırıcılık önleme, hizmetin iyileştirilmesi, sunucu
                günlükleri) ve <strong>açık rıza</strong> (bülten, uygulama haberleri, isteğe bağlı profil fotoğrafı). Rızaya dayalı
                işlemlerde rızanı dilediğin zaman geri alabilirsin; bu, geri alma öncesindeki işlemlerin hukuka uygunluğunu etkilemez.
              </p>

              <h2 id="paylasim">4. Verileri kimlerle paylaşıyoruz?</h2>
              <p>Verilerini satmıyoruz. Yalnızca aşağıdaki durumlarda ve gerektiği kadarıyla paylaşırız:</p>
              <ul>
                <li>
                  <strong>Kaptanlar ve tekne işletmeleri:</strong> rezervasyon talebi gönderdiğinde adın, iletişim bilgilerin, misafir
                  sayısı, tarihler ve mesajın ilgili kaptanla paylaşılır; aksi halde rezervasyon yapılamaz. Kaptanlar bu bilgileri
                  yalnızca rezervasyonu yürütmek için kullanabilir.
                </li>
                <li>
                  <strong>Hizmet sağlayıcılarımız</strong> (veri işleyen sıfatıyla, bizim talimatımızla ve sözleşmeyle bağlı olarak):
                  <ul>
                    <li>Supabase — kimlik doğrulama, veritabanı ve dosya depolama</li>
                    <li>Vercel — web sitesinin ve uygulama sunucularının barındırılması</li>
                    <li>Resend — rezervasyon, mesaj ve hesap e-postalarının gönderilmesi ve e-posta yanıtlarının alınması</li>
                    <li>iyzico ve benzeri lisanslı ödeme kuruluşları — ödemelerin alınması ve kaptanlara aktarılması</li>
                    <li>Google — Google ile giriş ve Google Haritalar</li>
                    <li>Cloudflare — Turnstile bot koruması</li>
                    <li>Anthropic — AhoyBoat Asistan yanıtlarının üretilmesi</li>
                  </ul>
                </li>
                <li>
                  <strong>Resmi makamlar:</strong> yasal bir zorunluluk, mahkeme kararı ya da yetkili kurum talebi olduğunda.
                </li>
                <li>
                  <strong>Şirket devri:</strong> AhoyBoat’un devri ya da birleşmesi halinde, bu politikaya bağlı kalınması koşuluyla.
                </li>
              </ul>
              <p>
                Bu sağlayıcıların bir kısmının sunucuları yurt dışındadır (Avrupa Birliği ve Amerika Birleşik Devletleri). Yurt dışına
                aktarımlar, KVKK m. 9 ve GDPR’nin ilgili hükümlerine uygun olarak, sağlayıcılarla yapılan veri işleme sözleşmeleri ve
                standart sözleşme hükümleri çerçevesinde yapılır.
              </p>

              <h2 id="cerezler">5. Çerezler ve yerel depolama</h2>
              <p>Yalnızca Platformun çalışması için zorunlu çerez ve tarayıcı depolama alanlarını kullanırız:</p>
              <ul>
                <li>
                  <strong>Oturum:</strong> giriş yaptığında oturumunu açık tutan kimlik doğrulama anahtarları (Supabase oturum verisi
                  ve yenileme çerezi). Çıkış yaptığında silinir.
                </li>
                <li>
                  <strong>Tercihler:</strong> arama formunda seçtiğin yer, tarih gibi bilgilerin sayfalar arasında korunması.
                </li>
                <li>
                  <strong>Güvenlik:</strong> Cloudflare Turnstile’ın bot doğrulaması için kullandığı kısa ömürlü çerezler.
                </li>
              </ul>
              <p>
                Analitik, reklam ya da pazarlama çerezi kullanmıyoruz; bu nedenle bir çerez onay bandı göstermiyoruz. Tarayıcından
                çerezleri silebilir ya da engelleyebilirsin; bu durumda oturum açma gibi özellikler çalışmayabilir.
              </p>

              <h2 id="saklama">6. Verileri ne kadar saklıyoruz?</h2>
              <ul>
                <li>
                  <strong>Hesap verileri:</strong> hesabın açık olduğu sürece. Hesabını sildiğinde kişisel verilerin 30 gün içinde
                  silinir ya da anonim hale getirilir.
                </li>
                <li>
                  <strong>Rezervasyon, ödeme ve fatura kayıtları:</strong> Vergi Usul Kanunu ve Türk Ticaret Kanunu gereği 10 yıl.
                </li>
                <li>
                  <strong>Mesajlar ve destek yazışmaları:</strong> ilgili rezervasyonun bitiminden itibaren 3 yıl (olası uyuşmazlıklar
                  için), sonra silinir.
                </li>
                <li>
                  <strong>Sunucu günlükleri:</strong> en fazla 90 gün.
                </li>
                <li>
                  <strong>Bülten kayıtları:</strong> çıkana kadar; çıktığında e-posta adresin listeden kaldırılır.
                </li>
              </ul>

              <h2 id="haklar">7. Hakların</h2>
              <p>KVKK m. 11 ve GDPR m. 15–22 kapsamında şu haklara sahipsin:</p>
              <ul>
                <li>Hangi verilerinin işlendiğini öğrenme ve bir kopyasını isteme</li>
                <li>Eksik ya da yanlış verilerin düzeltilmesini isteme</li>
                <li>Verilerinin silinmesini ya da anonim hale getirilmesini isteme (yasal saklama süreleri saklıdır)</li>
                <li>İşlemeye itiraz etme ve rızanı geri alma</li>
                <li>Verilerini yapılandırılmış, makine tarafından okunabilir biçimde alma (taşınabilirlik)</li>
                <li>Türkiye’de Kişisel Verileri Koruma Kurulu’na, AB’de bulunduğun ülkenin denetim makamına şikâyette bulunma</li>
              </ul>
              <p>
                Başvurularını <a href={`mailto:${CONTACT}`}>{CONTACT}</a> adresine, hesabına kayıtlı e-posta adresinden gönderebilirsin.
                Başvurunu en geç 30 gün içinde ücretsiz olarak yanıtlarız. Hesabını ve verilerini silmek için aynı adrese “hesabımı
                sil” yazman yeterlidir.
              </p>

              <h2 id="google">8. Google ile giriş ve Google kullanıcı verileri</h2>
              <p>
                “Google ile devam et” seçeneğini kullandığında Google’dan yalnızca şu bilgileri alırız: adın, e-posta adresin, profil
                fotoğrafın ve Google hesap kimliğin (OpenID Connect kapsamındaki <em>openid</em>, <em>email</em> ve <em>profile</em>{' '}
                izinleri). Bu bilgileri AhoyBoat hesabını oluşturmak ya da mevcut hesabınla eşleştirmek, sana adınla hitap etmek ve
                profilinde fotoğrafını göstermek için kullanırız.
              </p>
              <p>
                Google’dan aldığımız verilerin kullanımı ve başka hizmetlere aktarımı,{' '}
                <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">
                  Google API Hizmetleri Kullanıcı Verileri Politikası
                </a>
                ’na ve bu politikanın Sınırlı Kullanım (Limited Use) gerekliliklerine uygundur. Google verilerini reklam amacıyla
                kullanmayız, satmayız, yapay zekâ modeli eğitmek için kullanmayız ve hizmeti sunmak için gerekli olan sağlayıcılar
                dışında kimseyle paylaşmayız. Google hesabının AhoyBoat’a verdiği izni istediğin zaman{' '}
                <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">
                  Google hesap ayarlarından
                </a>{' '}
                kaldırabilirsin.
              </p>

              <h2 id="guvenlik">9. Güvenlik</h2>
              <p>
                Verilerin aktarım sırasında TLS ile şifrelenir. Şifreler yalnızca güçlü tek yönlü özet (hash) olarak saklanır. Kaptan
                belgeleri erişimi kısıtlı depolama alanlarında tutulur ve yalnızca inceleme yetkisi olan ekip üyeleri tarafından
                görüntülenebilir. Hesaplara erişim rol bazlıdır ve kayıt altına alınır. Buna rağmen internet üzerinden hiçbir aktarım
                yüzde yüz güvenli değildir; bir veri ihlali olması halinde yasal süreler içinde seni ve ilgili makamları bilgilendiririz.
              </p>

              <h2 id="cocuklar">10. Çocuklar</h2>
              <p>
                Platform 18 yaşından küçüklere yönelik değildir ve bilerek 18 yaş altından veri toplamayız. Bir çocuğa ait verinin bize
                ulaştığını fark edersek sileriz. Böyle bir durumu bize bildirebilirsin.
              </p>

              <h2 id="degisiklikler">11. Bu politikadaki değişiklikler</h2>
              <p>
                Hizmetlerimiz değiştikçe bu metni güncelleyebiliriz. Önemli değişiklikleri sitede duyurur ve gerekirse e-posta ile
                bildiririz. Yürürlükteki sürüm her zaman bu sayfada, en üstteki “son güncelleme” tarihiyle yer alır.
              </p>

              <h2 id="iletisim">12. İletişim</h2>
              <p>
                Gizlilikle ilgili her türlü soru ve başvuru için: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>
                <br />
                AhoyBoat · www.ahoyboat.com
              </p>

              <hr className="sh-legal-hr" />

              <h2 id="english">Privacy Policy (English summary)</h2>
              <p>
                This is a summary of the Turkish policy above, which is the binding version. AhoyBoat operates
                www.ahoyboat.com and the Captain Panel, a marketplace connecting guests with boat captains and charter companies in
                Türkiye. AhoyBoat is the data controller; contact us at <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
              </p>
              <h3>Data we collect</h3>
              <ul>
                <li>
                  <strong>Account:</strong> name, e-mail, password (stored only as a one-way hash), optional phone number and profile
                  photo, language.
                </li>
                <li>
                  <strong>Sign in with Google:</strong> your Google name, e-mail address, profile picture and account ID (the
                  <em> openid</em>, <em>email</em> and <em>profile</em> scopes only). We never see your Google password and do not
                  access your calendar, contacts or files.
                </li>
                <li>
                  <strong>Captain and company accounts:</strong> business name, address, boat and licence documents, bank details for
                  payouts, identity verification documents.
                </li>
                <li>
                  <strong>Bookings and messages:</strong> name, e-mail, phone, party size, dates, chosen boat or experience, payment
                  preference, messages exchanged with the captain, reviews.
                </li>
                <li>
                  <strong>Payments:</strong> processed by licensed payment providers such as iyzico; card numbers never reach our
                  servers. We keep amount, currency, status and the provider’s transaction reference.
                </li>
                <li>
                  <strong>Newsletter, support requests, AhoyBoat Assistant chat:</strong> the e-mail or message you send. Assistant
                  messages are sent to Anthropic to generate a reply, only use public listing data and are not stored in our database.
                </li>
                <li>
                  <strong>Technical data:</strong> IP address, browser and device type, pages requested, server logs, Cloudflare
                  Turnstile bot-protection data, Google Maps usage data when you view a map.
                </li>
              </ul>
              <h3>How we use it</h3>
              <p>
                To create and secure your account, relay booking requests to captains and notify you of the outcome, run messaging and
                e-mail notifications, process payments, payouts, refunds and cashback, review captain documents, answer support
                requests, prevent fraud and abuse, send newsletters with your consent, and meet legal obligations. We do not use your
                data for automated decision-making or profiling.
              </p>
              <h3>Legal bases</h3>
              <p>
                Performance of a contract, legal obligation, legitimate interests (security, fraud prevention, service improvement)
                and consent (newsletter, optional profile photo). You can withdraw consent at any time.
              </p>
              <h3>Sharing</h3>
              <p>
                We never sell personal data. We share booking details with the captain you book with, and use processors bound by
                contract: Supabase (authentication, database, storage), Vercel (hosting), Resend (e-mail), iyzico and similar licensed
                payment institutions, Google (Sign in with Google, Maps), Cloudflare (Turnstile) and Anthropic (assistant replies).
                Some providers are located in the EU and the US; transfers rely on data-processing agreements and standard contractual
                clauses. We disclose data to authorities only when legally required.
              </p>
              <h3>Cookies</h3>
              <p>
                Only strictly necessary cookies and browser storage: session tokens, search preferences and Turnstile security cookies.
                No analytics, advertising or marketing cookies.
              </p>
              <h3>Retention</h3>
              <p>
                Account data while your account exists (deleted or anonymised within 30 days of deletion); booking, payment and invoice
                records for 10 years as required by Turkish tax and commercial law; messages and support threads for 3 years after the
                booking; server logs up to 90 days; newsletter addresses until you unsubscribe.
              </p>
              <h3>Your rights</h3>
              <p>
                Access, rectification, erasure, restriction, objection, data portability and withdrawal of consent, plus the right to
                lodge a complaint with the Turkish Personal Data Protection Authority or your local EU supervisory authority. E-mail{' '}
                <a href={`mailto:${CONTACT}`}>{CONTACT}</a>; we reply within 30 days, free of charge. Writing “delete my account” is
                enough to have your account and data removed.
              </p>
              <h3>Google user data</h3>
              <p>
                Our use and transfer of information received from Google APIs adheres to the{' '}
                <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">
                  Google API Services User Data Policy
                </a>
                , including the Limited Use requirements. Google data is used only to create or match your AhoyBoat account and show your
                name and photo; it is never used for advertising, sold, or used to train AI models. You can revoke AhoyBoat’s access at any
                time in your Google account permissions.
              </p>
              <h3>Children, security, changes</h3>
              <p>
                The platform is not directed at anyone under 18. Data is encrypted in transit; passwords are hashed; document storage
                is access-restricted. We will announce material changes on this page and, where appropriate, by e-mail. Last updated:
                18 December 2026.
              </p>

              <p className="sh-legal-back">
                <Link href="/">← Ana sayfaya dön</Link>
              </p>
            </div>
          </article>
        </div>
      </section>
    </div>
  )
}
