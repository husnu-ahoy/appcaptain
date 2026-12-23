import { renderEmail, type RenderedEmail } from "../layout.js";
import { captainUrl } from "../links.js";
import { hello } from "./format.js";

export function captainPasswordReset(opts: { name: string | null; url: string; validMinutes: number }): RenderedEmail {
  return renderEmail({
    subject: "Şifreni sıfırla – Ahoy Kaptan",
    preheader: "Yeni şifreni belirlemek için bağlantı içeride.",
    heading: "Şifreni sıfırla",
    greeting: hello(opts.name, "kaptan"),
    paragraphs: ["Ahoy kaptan hesabın için şifre sıfırlama isteği aldık. Yeni şifreni belirlemek için aşağıdaki düğmeye tıkla."],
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
    subject: "Şifren değiştirildi – Ahoy Kaptan",
    heading: "Şifren değiştirildi",
    greeting: hello(opts.name, "kaptan"),
    paragraphs: [
      "Ahoy kaptan hesabının şifresi az önce değiştirildi ve açık oturumların kapatıldı.",
      "Bu değişikliği sen yapmadıysan hemen destek ekibimize yaz.",
    ],
    button: { label: "Giriş yap", url: captainUrl("/giris") },
    footer: "Bu e-postayı kaptan hesabının güvenliğiyle ilgili olduğu için aldın.",
  });
}

export function captainWelcome(opts: { name: string | null }): RenderedEmail {
  return renderEmail({
    subject: "Ahoy'a hoş geldin, kaptan",
    preheader: "İlk ilanını oluştur, incelemeden sonra yayına girsin.",
    heading: "Ahoy'a hoş geldin",
    greeting: hello(opts.name, "kaptan"),
    paragraphs: [
      "Kaptan hesabın hazır. İlk ilanını oluşturup incelemeye gönderdiğinde ekibimiz kontrol eder; onaylanınca ilanın yayına girer ve misafirler rezervasyon talebi gönderebilir.",
      "Rezervasyon talepleri ve misafir mesajları geldiğinde sana e-postayla haber vereceğiz.",
    ],
    button: { label: "İlanını oluştur", url: captainUrl("/teknelerim/yeni") },
    footer: "Bu e-postayı Ahoy'da kaptan hesabı açtığın için aldın.",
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
    subject: "Kaptan hesabın hazır – Ahoy",
    preheader: "Şifreni belirle, kaptan paneline giriş yap.",
    heading: opts.reason === "team" ? "Kaptan hesabın oluşturuldu" : "Kaptan hesabını etkinleştir",
    greeting: hello(opts.name, "kaptan"),
    paragraphs: [
      opts.reason === "team"
        ? `Ahoy ekibi senin için bir kaptan hesabı açtı; kaydın başarıyla tamamlandı. ${listingLine}`
        : `Kaptan hesabın için henüz şifre belirlenmemiş. Aşağıdaki düğmeyle şifreni belirleyip giriş yapabilirsin.`,
      "Şifreni belirledikten sonra kaptan panelinden ilanlarını düzenleyebilir, rezervasyon taleplerini ve misafir mesajlarını yönetebilir, profil bilgilerini ve şifreni istediğin zaman değiştirebilirsin.",
    ],
    details: [
      { label: "Giriş e-postan", value: opts.email },
      ...boats.map((b) => ({ label: b.title || "İsimsiz ilan", value: LISTING_STATUS_LABEL[b.status] ?? b.status })),
    ],
    quote: opts.note?.trim() ? { label: "Ahoy ekibinden not", text: opts.note.trim() } : undefined,
    button: { label: "Şifreni belirle ve giriş yap", url: opts.url },
    notes: [
      `Bağlantı ${opts.validDays} gün geçerli ve yalnızca bir kez kullanılabilir.`,
      `Süresi dolarsa giriş sayfasındaki "Şifremi unuttum" ile yeni bağlantı isteyebilirsin: ${captainUrl("/sifremi-unuttum")}`,
    ],
    footer:
      opts.reason === "team"
        ? "Bu e-postayı Ahoy ekibi senin adına bir kaptan hesabı açtığı için aldın. Bir yanlışlık olduğunu düşünüyorsan destek ekibimize yaz."
        : "Bu e-postayı kaptan hesabın için giriş bağlantısı istendiği için aldın. Bu isteği sen yapmadıysan e-postayı yok say.",
  });
}

export function captainAccountActivated(opts: { name: string | null }): RenderedEmail {
  return renderEmail({
    subject: "Kaptan hesabın etkin – Ahoy",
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
