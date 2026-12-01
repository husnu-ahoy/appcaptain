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
    button: { label: "Giriş yap", url: captainUrl("/login") },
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
    button: { label: "İlanını oluştur", url: captainUrl("/boats/new") },
    footer: "Bu e-postayı Ahoy'da kaptan hesabı açtığın için aldın.",
  });
}
