import { renderEmail, type RenderedEmail } from "../layout.js";
import { captainUrl } from "../links.js";
import { day, hello } from "./format.js";

export function captainPasswordReset(opts: { name: string | null; url: string; validMinutes: number }): RenderedEmail {
  return renderEmail({
    subject: "Şifreni sıfırla – AhoyBoat Kaptan",
    preheader: "Yeni şifreni belirlemek için bağlantı içeride.",
    side: "Kaptan",
    heading: "Şifreni sıfırla",
    greeting: hello(opts.name, "kaptan"),
    paragraphs: ["AhoyBoat kaptan hesabın için şifre sıfırlama isteği aldık. Yeni şifreni belirlemek için aşağıdaki düğmeye tıkla."],
    button: { label: "Yeni şifre belirle", url: opts.url },
    notes: [
      `Bağlantı ${opts.validMinutes} dakika geçerli ve yalnızca bir kez kullanılabilir.`,
      "Bu isteği sen yapmadıysan bu e-postayı yok say; şifren değişmez.",
    ],
    footer: "Bu e-postayı kaptan hesabın için şifre sıfırlama istendiği için aldın.",
  });
}

export function captainPasswordChanged(opts: { name: string | null }): RenderedEmail {
  return renderEmail({
    subject: "Şifren değiştirildi – AhoyBoat Kaptan",
    side: "Kaptan",
    heading: "Şifren değiştirildi",
    greeting: hello(opts.name, "kaptan"),
    paragraphs: [
      "AhoyBoat kaptan hesabının şifresi az önce değiştirildi ve açık oturumların kapatıldı.",
      "Bu değişikliği sen yapmadıysan hemen destek ekibimize yaz.",
    ],
    button: { label: "Giriş yap", url: captainUrl("/giris") },
    footer: "Bu e-postayı kaptan hesabının güvenliğiyle ilgili olduğu için aldın.",
  });
}

/** Step 1 of the sign-up form. The code is not in the subject: lock screens show subjects. */
export function captainSignupCode(opts: { name: string | null; code: string; validMinutes: number }): RenderedEmail {
  return renderEmail({
    subject: "Doğrulama kodun – AhoyBoat Kaptan",
    preheader: "Kaptan hesabını açmak için kodun içeride.",
    side: "Kaptan",
    heading: "E-posta adresini doğrula",
    greeting: hello(opts.name, "kaptan"),
    paragraphs: ["Kaptan hesabını açmak için bu kodu kayıt ekranına yaz."],
    code: opts.code,
    notes: [
      `Kod ${opts.validMinutes} dakika geçerli ve yalnızca bir kez kullanılabilir.`,
      "Bu kodu kimseyle paylaşma. AhoyBoat ekibi senden kodunu istemez.",
      "Bu isteği sen yapmadıysan e-postayı yok say; kod girilmeden hesap açılmaz.",
    ],
    footer: "Bu e-postayı bu adresle AhoyBoat kaptan hesabı açılmak istendiği için aldın.",
  });
}

/** The captain asked for calendar invitations at another address. */
export function captainCalendarCode(opts: { name: string | null; code: string; validMinutes: number }): RenderedEmail {
  return renderEmail({
    subject: "Takvim e-postanı doğrula – AhoyBoat Kaptan",
    preheader: "Rezervasyon davetlerinin bu adrese gelmesi için kodun içeride.",
    side: "Kaptan",
    heading: "Takvim e-postanı doğrula",
    greeting: hello(opts.name, "kaptan"),
    paragraphs: ["Rezervasyon davetlerinin bu adrese gelmesi için bu kodu kaptan panelindeki profil sayfana yaz."],
    code: opts.code,
    notes: [
      `Kod ${opts.validMinutes} dakika geçerli.`,
      "Bu isteği sen yapmadıysan e-postayı yok say; kod girilmeden bu adrese davet gönderilmez.",
    ],
    footer: "Bu e-postayı, bir AhoyBoat kaptanı takvim davetleri için bu adresi yazdığı için aldın.",
  });
}

/** Somebody used the sign-up form with an address that already has an account. */
export function captainAlreadyRegistered(opts: { name: string | null }): RenderedEmail {
  return renderEmail({
    subject: "Kaptan hesabın zaten var – AhoyBoat",
    preheader: "Yeni hesap açmana gerek yok, giriş yapabilirsin.",
    side: "Kaptan",
    heading: "Bu adresle bir hesabın var",
    greeting: hello(opts.name, "kaptan"),
    paragraphs: ["Bu e-posta adresiyle yeniden kayıt olunmak istendi. Kaptan hesabın zaten açık; giriş yaparak devam edebilirsin."],
    button: { label: "Giriş yap", url: captainUrl("/giris") },
    secondary: { label: "Şifremi unuttum", url: captainUrl("/sifremi-unuttum") },
    notes: ["Bu isteği sen yapmadıysan bu e-postayı yok say; hesabında bir değişiklik olmaz."],
    footer: "Bu e-postayı bu adresle AhoyBoat kaptan kaydı denendiği için aldın.",
  });
}

/** Someone tried to sign up with the address of an account whose deletion is under way. */
export function captainAccountClosed(opts: { name: string | null }): RenderedEmail {
  return renderEmail({
    subject: "Bu adresteki hesap siliniyor – AhoyBoat Kaptan",
    preheader: "Silme işlemi bitince bu adresle yeniden kayıt olabilirsin.",
    side: "Kaptan",
    heading: "Bu adresteki hesap siliniyor",
    greeting: hello(opts.name, "kaptan"),
    paragraphs: [
      "Bu e-posta adresiyle yeniden kayıt olunmak istendi. Bu adresteki kaptan hesabı silinme sürecinde olduğu için şimdilik yeni hesap açılamıyor.",
      "Silme işlemi bitince aynı adresle yeniden kayıt olabilirsin. Yardıma ihtiyacın olursa bu e-postayı yanıtla.",
    ],
    notes: ["Bu isteği sen yapmadıysan bu e-postayı yok say; bir değişiklik olmaz."],
    footer: "Bu e-postayı bu adresle AhoyBoat kaptan kaydı denendiği için aldın.",
  });
}

/** Sent when the captain closes their account. */
export function captainDeletionConfirmed(opts: { name: string | null; purgeAt: Date; appleLinked: boolean }): RenderedEmail {
  return renderEmail({
    subject: "Hesabın kapatıldı – AhoyBoat Kaptan",
    preheader: `Bilgilerin ${day(opts.purgeAt)} tarihinde silinecek.`,
    side: "Kaptan",
    heading: "Hesabın kapatıldı",
    greeting: hello(opts.name, "kaptan"),
    paragraphs: [
      "İsteğin üzerine kaptan hesabını kapattık. İlanların yayından kalktı ve tüm cihazlardaki oturumların kapandı.",
      "Adın, iletişim bilgilerin, fotoğrafların ve belgelerin aşağıdaki tarihte silinir. Geçmiş rezervasyon ve ödeme kayıtları yasal süre boyunca saklanır.",
    ],
    details: [{ icon: "date", label: "Silinme tarihi", value: day(opts.purgeAt) }],
    notes: [
      "Bu isteği sen yapmadıysan silinme tarihinden önce bu e-postayı yanıtla.",
      ...(opts.appleLinked ? ["Apple ile giriş iznini iPhone'unda Ayarlar > adın > Apple ile Giriş Yap bölümünden de kaldırabilirsin."] : []),
    ],
    footer: "Bu e-postayı kaptan hesabını sildiğin için aldın.",
  });
}

export function captainWelcome(opts: { name: string | null }): RenderedEmail {
  return renderEmail({
    subject: "AhoyBoat'a hoş geldin, kaptan",
    preheader: "İlk ilanını oluştur, incelemeden sonra yayına girsin.",
    side: "Kaptan",
    art: "wave",
    heading: "AhoyBoat'a hoş geldin",
    greeting: hello(opts.name, "kaptan"),
    paragraphs: [
      "Kaptan hesabın hazır. Şimdi ilk ilanını oluşturabilirsin.",
    ],
    steps: {
      title: "İlanın nasıl yayına girer?",
      items: [
        { icon: "edit", text: "İlanını oluştur ve incelemeye gönder." },
        { icon: "check", text: "Ekibimiz ilanını kontrol eder; onaylanınca ilanın yayına girer." },
        { icon: "date", text: "Misafirler rezervasyon talebi gönderir. Talep ve mesajları sana e-postayla haber veririz." },
      ],
    },
    button: { label: "İlanını oluştur", url: captainUrl("/teknelerim/yeni") },
    footer: "Bu e-postayı AhoyBoat'ta kaptan hesabı açtığın için aldın.",
  });
}

const LISTING_STATUS_LABEL: Record<string, string> = {
  DRAFT: "Taslak",
  PENDING_REVIEW: "İncelemede",
  ACTIVE: "Yayında",
  REJECTED: "Düzeltme bekliyor",
  SUSPENDED: "Askıda",
};

/**
 * "Kaptan hesabın hazır": the Ahoy team opened the account (and maybe listed
 * boats for the captain); the button sets the first password. Also sent when
 * a captain without a password yet asks for "Şifremi unuttum".
 */
export function captainAccountInvite(opts: {
  name: string | null;
  email: string;
  url: string;
  validDays: number;
  boats: Array<{ title: string | null; status: string }>;
  /** Optional message from the team, shown as a quote. */
  note?: string | null;
  /** "team": sent from the admin panel; "self": the captain asked for a new link. */
  reason: "team" | "self";
}): RenderedEmail {
  const boats = opts.boats.slice(0, 10);
  const listingLine =
    boats.length === 1
      ? "İlk ilanın da hazırlandı; aşağıda durumunu görebilirsin."
      : boats.length > 1
        ? "İlanların da hazırlandı; aşağıda durumlarını görebilirsin."
        : "Giriş yaptıktan sonra ilk ilanını oluşturabilirsin.";
  return renderEmail({
    subject: "Kaptan hesabın hazır – AhoyBoat",
    preheader: "Şifreni belirle, kaptan paneline giriş yap.",
    side: "Kaptan",
    art: "wave",
    heading: opts.reason === "team" ? "Kaptan hesabın oluşturuldu" : "Kaptan hesabını etkinleştir",
    greeting: hello(opts.name, "kaptan"),
    paragraphs: [
      opts.reason === "team"
        ? `AhoyBoat ekibi senin için bir kaptan hesabı açtı; kaydın başarıyla tamamlandı. ${listingLine}`
        : `Kaptan hesabın için henüz şifre belirlenmemiş. Aşağıdaki düğmeyle şifreni belirleyip giriş yapabilirsin.`,
    ],
    details: [
      { icon: "mail" as const, label: "Giriş e-postan", value: opts.email },
      ...boats.map((b) => ({ icon: "boat" as const, label: b.title || "İsimsiz ilan", value: LISTING_STATUS_LABEL[b.status] ?? b.status })),
    ],
    quote: opts.note?.trim() ? { label: "AhoyBoat ekibinden not", text: opts.note.trim() } : undefined,
    steps: {
      title: "Kaptan panelinde neler yaparsın?",
      items: [
        { icon: "boat", text: "İlanlarını düzenlersin." },
        { icon: "date", text: "Rezervasyon taleplerini ve takvimini yönetirsin." },
        { icon: "chat", text: "Misafirlerin mesajlarını yanıtlarsın." },
      ],
    },
    button: { label: "Şifreni belirle ve giriş yap", url: opts.url },
    notes: [
      `Bağlantı ${opts.validDays} gün geçerli ve yalnızca bir kez kullanılabilir.`,
      `Süresi dolarsa giriş sayfasındaki "Şifremi unuttum" ile yeni bağlantı isteyebilirsin: ${captainUrl("/sifremi-unuttum")}`,
    ],
    footer:
      opts.reason === "team"
        ? "Bu e-postayı AhoyBoat ekibi senin adına bir kaptan hesabı açtığı için aldın. Bir yanlışlık olduğunu düşünüyorsan destek ekibimize yaz."
        : "Bu e-postayı kaptan hesabın için giriş bağlantısı istendiği için aldın. Bu isteği sen yapmadıysan e-postayı yok say.",
  });
}

export function captainAccountActivated(opts: { name: string | null }): RenderedEmail {
  return renderEmail({
    subject: "Kaptan hesabın etkin – AhoyBoat",
    side: "Kaptan",
    art: "happy",
    heading: "Hesabın etkinleştirildi",
    greeting: hello(opts.name, "kaptan"),
    paragraphs: [
      "Şifreni belirledin; kaptan hesabın artık kullanıma hazır. Giriş yaparak ilanlarını, rezervasyonlarını ve mesajlarını yönetebilirsin.",
      "Bu işlemi sen yapmadıysan hemen destek ekibimize yaz.",
    ],
    button: { label: "Giriş yap", url: captainUrl("/giris") },
    footer: "Bu e-postayı kaptan hesabının güvenliğiyle ilgili olduğu için aldın.",
  });
}
