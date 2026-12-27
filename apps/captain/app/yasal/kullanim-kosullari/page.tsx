import type { Metadata } from "next";
import Link from "next/link";
import { LegalTitle, Section } from "../components";

export const metadata: Metadata = { title: "Kullanım Koşulları — AhoyBoat Partner" };

export default function TermsPage() {
  return (
    <article>
      <LegalTitle title="Kullanım Koşulları" />

      <Section title="1. Taraflar ve Kapsam">
        <p>
          Bu Kullanım Koşulları, AhoyBoat platformunu işleten SeaHub Teknoloji A.Ş.
          (&quot;Platform&quot;) ile platforma kayıtlı tekne sahipleri / kaptanlar
          (&quot;Kaptan&quot;) arasındaki ilişkiyi düzenlemektedir. Koşullar partner.ahoyboat.com
          sitesi ve AhoyBoat Partner uygulaması için geçerlidir. Platforma kayıt olarak bu koşulları
          kabul etmiş sayılırsınız. Platformu yalnızca 18 yaşını doldurmuş kişiler kullanabilir.
        </p>
      </Section>

      <Section title="2. Platform Hizmetleri">
        <p>AhoyBoat aşağıdaki hizmetleri sunar:</p>
        <ul>
          <li>Tekne listeleme ve yönetim paneli</li>
          <li>Rezervasyon talep ve yönetim sistemi</li>
          <li>Misafir-kaptan iletişim altyapısı</li>
          <li>Ödeme aracılık hizmeti</li>
          <li>Takvim ve müsaitlik yönetimi</li>
        </ul>
        <p>
          AhoyBoat bir kiralama şirketi değildir; kiralama işlemi doğrudan Kaptan ile misafir
          arasında gerçekleşir. Platform yalnızca aracı konumundadır.
        </p>
      </Section>

      <Section title="3. Kaptan Yükümlülükleri">
        <ul>
          <li>Tekne bilgilerinin eksiksiz ve doğru girilmesi</li>
          <li>Geçerli sigorta, mülkiyet belgesi ve yasal izinlerin temini</li>
          <li>Rezervasyon taleplerine 24 saat içinde yanıt verilmesi</li>
          <li>
            Onaylanan rezervasyonlarda teknenin belirtilen tarih ve koşullarda hazır bulundurulması
          </li>
          <li>Platform üzerinden gelen misafirlerle platform dışı anlaşma yapılmaması</li>
        </ul>
      </Section>

      <Section title="4. Komisyon ve Ödeme">
        <p>
          Platform, her tamamlanan rezervasyon üzerinden brüt kiralama bedelinin{" "}
          <strong>%15&apos;i</strong> oranında hizmet komisyonu tahsil eder. Kaptanın net kazancı
          (brüt — komisyon) rezervasyon tamamlanmasından itibaren <strong>3-5 iş günü</strong>{" "}
          içinde bildirilen banka hesabına aktarılır.
        </p>
        <p>
          Platform üzerinden alınan ödemeler rezervasyon başlamadan önce kaptana aktarılmaz. Bazı
          rezervasyonlarda misafir ödemeyi doğrudan kaptana yapar.
        </p>
        <p>AhoyBoat Partner uygulaması ücretsizdir; uygulamada satın alma veya abonelik yoktur.</p>
      </Section>

      <Section title="5. İptal Politikası">
        <p>
          İptal koşulları tekne listeleme sırasında kaptan tarafından belirlenir (Esnek / Orta /
          Katı). Seçilen politika misafirlere ilan sayfasında açıkça gösterilir. Kaptan kaynaklı
          iptallerde misafire tam iade yapılır. Tekrarlanan iptaller hesabın askıya alınmasına yol
          açabilir.
        </p>
      </Section>

      <Section title="6. Hesap Askıya Alma ve Sonlandırma">
        <p>Platform aşağıdaki durumlarda kaptan hesabını askıya alabilir veya sonlandırabilir:</p>
        <ul>
          <li>Yanlış veya yanıltıcı tekne bilgisi paylaşımı</li>
          <li>Birden fazla onaylı rezervasyonu iptal etme</li>
          <li>Misafirlerden gelen doğrulanmış şikayetler</li>
          <li>Yasal mevzuata aykırı faaliyet</li>
          <li>Misafirlere veya AhoyBoat ekibine hakaret, tehdit veya taciz</li>
        </ul>
        <p>
          Hesabınızı uygulamadaki <strong>Menü &gt; Hesabımı sil</strong> bölümünden kendiniz de
          kapatabilirsiniz. Yanıt bekleyen talebiniz veya yaklaşan turunuz varsa önce bunların
          sonuçlanması gerekir.
        </p>
      </Section>

      <Section title="7. Mesajlaşma Kuralları">
        <p>
          Misafirlerle yazışmalarda hakaret, tehdit, taciz, ayrımcılık, cinsel veya müstehcen içerik
          ve dolandırıcılık yasaktır. Bu davranışlara hoşgörü gösterilmez.
        </p>
        <ul>
          <li>
            Ağır küfür, tehdit ve cinsel taciz içeren mesajlar otomatik süzgeçle engellenebilir ve
            karşı tarafa iletilmez.
          </li>
          <li>
            Kaptan da misafir de bir sohbeti şikayet edebilir ve karşı tarafı engelleyebilir.
            Engelleme, mevcut rezervasyonları iptal etmez.
          </li>
          <li>
            Şikayetler AhoyBoat ekibi tarafından 24 saat içinde incelenir. İnceleme için ekibimiz
            şikayet edilen sohbeti okuyabilir.
          </li>
          <li>
            Kuralı ihlal eden içerik kaldırılır, ihlal edenin hesabı askıya alınır veya kapatılır.
          </li>
        </ul>
        <p>İlan başlığı, açıklaması ve fotoğrafları için de aynı kurallar geçerlidir.</p>
      </Section>

      <Section title="8. Sorumluluk Sınırlaması">
        <p>
          AhoyBoat, teknenin fiziksel durumu, teknik arızalar veya deniz koşulları nedeniyle oluşan
          zararlardan sorumlu tutulamaz. Platform, kiralama ilişkisinin tarafı değildir; aracılık
          hizmeti sunmaktadır. Misafir güvenliği kaptanın sorumluluğundadır.
        </p>
      </Section>

      <Section title="9. Uygulanacak Hukuk">
        <p>
          Bu sözleşme Türk Hukuku&apos;na tabidir. Uyuşmazlıklarda İstanbul Mahkemeleri ve İcra
          Daireleri yetkilidir.
        </p>
      </Section>

      <Section title="10. İletişim">
        <p>
          Hukuki talepler ve bildirimler için:{" "}
          <Link href="mailto:destek@ahoyboat.com">destek@ahoyboat.com</Link>
        </p>
      </Section>
    </article>
  );
}
