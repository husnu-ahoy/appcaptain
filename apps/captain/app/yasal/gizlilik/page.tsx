import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "../../../components/ds";
import { LegalTitle, Section } from "../components";

export const metadata: Metadata = { title: "Gizlilik Politikası — AhoyBoat Partner" };

export default function PrivacyPage() {
  return (
    <article>
      <LegalTitle title="Gizlilik Politikası" />

      <Alert variant="info" className="cp-legal-intro">
        <p>
          Bu metin partner.ahoyboat.com sitesi ve AhoyBoat Partner uygulaması için geçerlidir. Veri
          sorumlusu SeaHub Teknoloji A.Ş. (AhoyBoat) şirketidir; bize{" "}
          <Link href="mailto:destek@ahoyboat.com">destek@ahoyboat.com</Link> adresinden
          ulaşabilirsiniz.
        </p>
      </Alert>

      <Section title="1. Toplanan Veriler">
        <p>Platform, aşağıdaki kişisel verileri işlemektedir:</p>
        <ul>
          <li>
            <strong>Kimlik:</strong> Ad, soyad ve varsa işletme adı
          </li>
          <li>
            <strong>İletişim:</strong> E-posta adresi, telefon numarası, adres
          </li>
          <li>
            <strong>Giriş:</strong> Şifreniz (yalnızca geri döndürülemez özet olarak). Google veya
            Apple ile giriş yaparsanız bu hizmetlerin verdiği hesap kimliği, e-posta adresi ve
            paylaşmayı seçtiyseniz adınız
          </li>
          <li>
            <strong>Profil:</strong> Eklerseniz fotoğrafınız ve kendinizi tanıttığınız metin
          </li>
          <li>
            <strong>Tekne:</strong> İlan bilgileri, fotoğraflar, fiyatlar, takvim, ruhsat ve sigorta
            belgeleri
          </li>
          <li>
            <strong>Doğrulama:</strong> Gerektiğinde bize ilettiğiniz kimlik doğrulama belgeleri
          </li>
          <li>
            <strong>Finansal:</strong> Ödeme aktarabilmemiz için bize ilettiğiniz banka hesap
            bilgisi ve ödeme geçmişi
          </li>
          <li>
            <strong>Mesajlar:</strong> Misafirlerle yazışmalarınız, şikayet ve engelleme kayıtları
            (şikayet edilen sohbetteki mesajların bir kopyası dahil)
          </li>
          <li>
            <strong>Bildirim:</strong> Bildirimlere izin verirseniz cihazınızın bildirim adresi ve
            bildirim tercihleriniz
          </li>
          <li>
            <strong>Kullanım:</strong> Oturum kayıtları, IP adresi, cihaz ve tarayıcı bilgisi
          </li>
        </ul>
        <p>
          Bu bilgileri siz girersiniz ya da platformu kullanırken oluşur. Google veya Apple ile
          giriş yaptığınızda bir kısmı bu hizmetlerden gelir.
        </p>
      </Section>

      <Section title="2. AhoyBoat Partner Uygulaması">
        <ul>
          <li>
            <strong>Kamera ve fotoğraflar:</strong> Yalnızca siz fotoğraf çektiğinizde veya
            seçtiğinizde kullanılır. Seçmediğiniz fotoğraflara erişilmez.
          </li>
          <li>
            <strong>Bildirimler:</strong> Yalnızca izin verirseniz gönderilir. Telefonunuzun
            ayarlarından istediğiniz an kapatabilirsiniz.
          </li>
          <li>
            <strong>Konum:</strong> Uygulama telefonunuzun konumunu istemez ve kullanmaz.
          </li>
          <li>
            <strong>Reklam ve izleme:</strong> Uygulamada reklam, analiz aracı veya sizi başka
            uygulamalarda izleyen bir araç yoktur.
          </li>
        </ul>
      </Section>

      <Section title="3. Yapay Zekâ Kullanımı">
        <p>
          <strong>Açıklama yazma:</strong> Tekne açıklamasını yapay zekâya yazdırmayı seçerseniz
          teknenin özellikleri (ad, tür, marka, kapasite, konum, kurallar) Anthropic şirketinin
          Claude hizmetine gönderilir. Uygulama göndermeden önce izninizi ister. Adınız,
          telefonunuz, e-postanız ve fiyatlarınız gönderilmez. Bu özellik isteğe bağlıdır;
          açıklamayı kendiniz de yazabilirsiniz.
        </p>
        <p>
          <strong>Çeviri:</strong> İlanınızda herkese açık olan metinler, yabancı misafirler için
          başka dillere çevrilirken aynı hizmete gönderilebilir. Hesap, iletişim ve mesaj
          bilgileriniz çeviriye gönderilmez.
        </p>
      </Section>

      <Section title="4. Verilerin Kullanım Amacı">
        <ul>
          <li>Platform hizmetlerinin sunulması ve rezervasyon yönetimi</li>
          <li>Kimlik doğrulama ve dolandırıcılık önleme</li>
          <li>Ödeme ve komisyon hesaplamaları</li>
          <li>Müşteri desteği ve bildirimlerin iletilmesi</li>
          <li>Şikayetlerin incelenmesi ve kullanıcıların güvenliği</li>
          <li>Yasal yükümlülüklerin yerine getirilmesi</li>
        </ul>
      </Section>

      <Section title="5. Veri Paylaşımı">
        <p>Kişisel verileriniz yalnızca şu durumlarda paylaşılır:</p>
        <ul>
          <li>
            <strong>İlan sayfası:</strong> İlk adınız (yoksa işletme adınız), profil fotoğrafınız ve
            kendinizi tanıttığınız metin ilanınızda herkese açık görünür. Soyadınız ve iletişim
            bilgileriniz görünmez.
          </li>
          <li>
            <strong>Misafirler:</strong> Rezervasyon onaylandığında adınız, telefonunuz ve
            e-postanız misafire; misafirin adı ve iletişim bilgisi size iletilir.
          </li>
          <li>
            <strong>Barındırma ve e-posta:</strong> Supabase, Vercel ve Resend
          </li>
          <li>
            <strong>Ödeme:</strong> Lisanslı ödeme kuruluşları
          </li>
          <li>
            <strong>Bildirimler:</strong> Expo ve Apple
          </li>
          <li>
            <strong>Giriş:</strong> Google veya Apple ile giriş yaparsanız ilgili şirket
          </li>
          <li>
            <strong>Adres arama ve takvim daveti:</strong> Google
          </li>
          <li>
            <strong>Yapay zekâ:</strong> Anthropic (3. maddede anlatıldığı gibi)
          </li>
          <li>
            <strong>Resmi makamlar:</strong> Mahkeme kararı veya resmi talep gibi yasal
            zorunluluklarda
          </li>
        </ul>
        <p>
          Hizmet sağlayıcılarımız verilerinizi yalnızca bize hizmet vermek için kullanır ve bu
          politikadakiyle eşdeğer düzeyde korumakla yükümlüdür. Bir kısmı yurt dışındadır.
        </p>
        <p>Verileriniz pazarlama amacıyla üçüncü taraflara satılmaz veya kiralanmaz.</p>
      </Section>

      <Section title="6. Veri Saklama ve Hesap Silme">
        <p>
          Hesap verileriniz hesabınız açık olduğu sürece saklanır. Hesabınızı uygulamadaki{" "}
          <strong>Menü &gt; Hesabımı sil</strong> bölümünden veya{" "}
          <Link href="mailto:destek@ahoyboat.com">destek@ahoyboat.com</Link> adresine yazarak
          silebilirsiniz.
        </p>
        <ul>
          <li>Hesabınız ve ilanlarınız hemen kapanır, tüm cihazlardaki oturumlarınız sonlanır.</li>
          <li>
            Adınız, iletişim bilgileriniz, belgeleriniz ve fotoğraflarınız <strong>30 gün</strong>{" "}
            sonra kalıcı olarak silinir.
          </li>
          <li>
            Rezervasyon ve ödeme kayıtları yasal zorunluluk gereği <strong>10 yıl</strong> saklanır.
          </li>
          <li>
            Misafirlerle yazışmalarınız ve şikayet kayıtları, olası uyuşmazlıklar için adınız
            çıkarılarak ilgili rezervasyonun bitiminden itibaren <strong>3 yıl</strong> saklanır.
          </li>
        </ul>
        <p>
          Apple ile giriş yaptıysanız bağlantıyı Apple hesabınızın ayarlarından da
          kaldırabilirsiniz.
        </p>
      </Section>

      <Section title="7. Çerezler">
        <p>
          Kaptan sitesi yalnızca çalışması için gereken çerezleri kullanır; uygulama çerez
          kullanmaz. Ayrıntılar <Link href="/yasal/cerezler">Çerez Politikası</Link> metnindedir.
        </p>
      </Section>

      <Section title="8. Güvenlik">
        <p>
          Verileriniz aktarım sırasında TLS ile şifrelenir. Belgeler erişimi kısıtlı alanlarda
          tutulur ve yalnızca yetkili ekip üyeleri tarafından görülebilir. Bir veri ihlali olursa
          sizi ve ilgili makamları yasal süreler içinde bilgilendiririz.
        </p>
      </Section>

      <Section title="9. Haklarınız ve İzninizi Geri Alma">
        <ul>
          <li>Verilerinize erişim ve kopyasını talep etme</li>
          <li>Yanlış verilerin düzeltilmesini isteme</li>
          <li>Kişisel verilerinizin silinmesini talep etme (yasal istisnalar saklı)</li>
          <li>Veri işlemeye itiraz etme</li>
          <li>Verdiğiniz izni dilediğiniz zaman geri alma</li>
        </ul>
        <p>
          Kamera, fotoğraf ve bildirim izinlerini telefonunuzun ayarlarından kapatabilirsiniz. Diğer
          talepleriniz için <Link href="mailto:destek@ahoyboat.com">destek@ahoyboat.com</Link>{" "}
          adresine yazın; en geç <strong>30 gün</strong> içinde ücretsiz yanıtlarız.
        </p>
      </Section>

      <Section title="10. Yaş Sınırı">
        <p>
          Platform 18 yaşından küçüklere yönelik değildir ve bilerek 18 yaş altından veri
          toplamayız. Böyle bir verinin bize ulaştığını fark edersek sileriz.
        </p>
      </Section>

      <Section title="11. Değişiklikler">
        <p>
          Bu metni hizmetlerimiz değiştikçe güncelleyebiliriz. Yürürlükteki sürüm, üstteki
          güncelleme tarihiyle birlikte her zaman bu sayfada yer alır.
        </p>
      </Section>
    </article>
  );
}
