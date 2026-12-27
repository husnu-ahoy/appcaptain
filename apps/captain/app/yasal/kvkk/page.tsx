import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "../../../components/ds";
import { LegalTitle, Section } from "../components";

export const metadata: Metadata = { title: "KVKK Aydınlatma Metni — AhoyBoat Partner" };

const ROWS: Array<[string, string, string]> = [
  ["Kimlik (ad, soyad, işletme adı)", "Hesap oluşturma, kimlik doğrulama", "Sözleşme ifası"],
  ["İletişim (e-posta, telefon, adres)", "Bildirimler, müşteri desteği", "Sözleşme ifası"],
  ["Giriş (Google veya Apple hesap kimliği)", "Hesabınıza güvenli giriş", "Sözleşme ifası"],
  [
    "Finansal (banka hesap bilgisi, ödeme geçmişi)",
    "Ödeme ve komisyon hesapları",
    "Sözleşme ifası, hukuki yükümlülük",
  ],
  ["Tekne ve kimlik doğrulama belgeleri", "Platform güvenilirliği", "Meşru menfaat"],
  ["Mesajlar", "Misafirle iletişim", "Sözleşme ifası"],
  ["Şikayet ve engelleme kayıtları", "Kullanıcı güvenliği", "Meşru menfaat"],
  ["Bildirim adresi", "Telefonunuza bildirim gönderme", "Açık rıza"],
  ["Oturum ve sunucu kayıtları", "Güvenlik, dolandırıcılık önleme", "Meşru menfaat"],
];

export default function KvkkPage() {
  return (
    <article>
      <LegalTitle title="KVKK Kapsamında Kişisel Verilerin İşlenmesine İlişkin Aydınlatma Metni" />

      <Alert variant="info" className="cp-legal-intro">
        <p>
          6698 sayılı Kişisel Verilerin Korunması Kanunu (&quot;KVKK&quot;) uyarınca, SeaHub
          Teknoloji A.Ş. olarak Veri Sorumlusu sıfatıyla kişisel verilerinizi aşağıda açıklanan amaç
          ve kapsamda işlemekteyiz.
        </p>
      </Alert>

      <Section title="1. Veri Sorumlusu">
        <p>
          <strong>SeaHub Teknoloji A.Ş.</strong> (AhoyBoat)
          <br />
          E-posta: <Link href="mailto:destek@ahoyboat.com">destek@ahoyboat.com</Link>
          <br />
          KEP: seahub@hs03.kep.tr
        </p>
      </Section>

      <Section title="2. İşlenen Kişisel Veriler ve İşleme Amaçları">
        <div className="cp-table-wrap">
          <table className="cp-table">
            <thead>
              <tr>
                <th>Veri Kategorisi</th>
                <th>İşleme Amacı</th>
                <th>Hukuki Dayanak</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map(([cat, purpose, basis]) => (
                <tr key={cat}>
                  <td>{cat}</td>
                  <td>{purpose}</td>
                  <td>{basis}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="cp-cards">
            {ROWS.map(([cat, purpose, basis]) => (
              <li key={cat} className="cp-card">
                <p className="cp-legal-card-title">{cat}</p>
                <dl className="cp-legal-dl">
                  <div>
                    <dt>İşleme Amacı</dt>
                    <dd>{purpose}</dd>
                  </div>
                  <div>
                    <dt>Hukuki Dayanak</dt>
                    <dd>{basis}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </div>
      </Section>

      <Section title="3. Kişisel Verilerin Aktarılması">
        <p>
          Kişisel verileriniz; ödeme hizmeti sağlayıcıları, yasal talep eden resmi kurumlar ve
          onaylanan rezervasyonlarda misafirlerle (ad ve iletişim bilgisi) paylaşılabilir.
        </p>
        <p>
          Barındırma, e-posta, bildirim, giriş, harita ve yapay zekâ hizmeti aldığımız
          sağlayıcıların (Supabase, Vercel, Resend, Expo, Apple, Google, Anthropic) bir kısmı yurt
          dışındadır. Bu aktarımlarda KVKK&apos;nın 9. maddesi çerçevesinde gerekli güvenceler
          sağlanır.
        </p>
      </Section>

      <Section title="4. Kişisel Verilerin Saklanma Süresi">
        <p>
          Hesap verileri hesabın açık olduğu süre boyunca, rezervasyon ve ödeme kayıtları Vergi Usul
          Kanunu ve Türk Ticaret Kanunu gereği <strong>10 yıl</strong> saklanır. Diğer veriler
          işleme amacı ortadan kalktığında silinir. Ayrıntılar{" "}
          <Link href="/yasal/gizlilik">Gizlilik Politikası</Link> metnindedir.
        </p>
      </Section>

      <Section title="5. KVKK Kapsamındaki Haklarınız">
        <p>KVKK&apos;nın 11. maddesi uyarınca aşağıdaki haklara sahipsiniz:</p>
        <ul>
          <li>Kişisel verilerinizin işlenip işlenmediğini öğrenme</li>
          <li>İşlenmişse bilgi talep etme</li>
          <li>Amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme</li>
          <li>Yurt içi / yurt dışında aktarıldığı üçüncü kişileri öğrenme</li>
          <li>Eksik veya yanlış işlenmişse düzeltilmesini isteme</li>
          <li>Silinmesini veya yok edilmesini isteme</li>
          <li>Düzeltme/silme işlemlerinin aktarılan üçüncü kişilere bildirilmesini isteme</li>
          <li>Münhasıran otomatik sistemler ile analiz edilmesine itiraz etme</li>
          <li>Kanuna aykırı işleme nedeniyle zararın giderilmesini talep etme</li>
        </ul>
        <p>
          Başvurularınızı hesabınıza kayıtlı e-posta adresinden{" "}
          <Link href="mailto:destek@ahoyboat.com">destek@ahoyboat.com</Link> adresine
          gönderebilirsiniz. Başvurular en geç <strong>30 gün</strong> içinde ücretsiz yanıtlanır.
          Yanıtımızı yeterli bulmazsanız Kişisel Verileri Koruma Kurulu&apos;na şikayette
          bulunabilirsiniz.
        </p>
      </Section>
    </article>
  );
}
