/**
 * Writes the Supabase Auth e-mail templates (customer sign-up, sign-in code,
 * password reset, reauthentication) in the Ahoy layout to
 * supabase/email-templates/. Supabase sends these e-mails itself; paste each
 * file into Supabase → Authentication → Emails → Templates.
 *
 *   pnpm --filter @ahoy/api exec tsx scripts/supabase-email-templates.ts
 *
 * {{ .Token }} and {{ .ConfirmationURL }} are Supabase's own placeholders,
 * filled in when it sends the e-mail.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { renderEmail, type EmailBody } from "../src/lib/mail/layout.js";

// The layout only accepts http(s) links, so a stand-in URL is swapped for
// Supabase's placeholder after rendering.
const URL_STAND_IN = "https://supabase.invalid/confirmation-url";
const TOKEN = "{{ .Token }}";
const FOOTER = "Bu e-postayı bu adresle AhoyBoat'ta işlem yapıldığı için aldın.";
const IGNORE = "Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin; hesabında bir değişiklik olmaz.";

const templates: Array<{ file: string; supabase: string; body: EmailBody }> = [
  {
    file: "confirm-signup.html",
    supabase: "Confirm sign up",
    body: {
      subject: "AhoyBoat hesabını doğrula",
      preheader: "Doğrulama kodun içeride.",
      art: "wave",
      heading: "E-posta adresini doğrula",
      // Code only: a link can be opened by mail scanners before the guest sees it.
      paragraphs: ["AhoyBoat'a hoş geldin! Hesabını açmak için bu kodu kayıt ekranına yaz."],
      code: TOKEN,
      notes: [
        "Kod kısa bir süre geçerlidir ve yalnızca bir kez kullanılabilir.",
        "Bu kodu kimseyle paylaşma. AhoyBoat ekibi senden kodunu istemez.",
        IGNORE,
      ],
      footer: FOOTER,
    },
  },
  {
    file: "magic-link.html",
    supabase: "Magic link or OTP",
    body: {
      subject: "AhoyBoat giriş kodun",
      preheader: "Giriş kodun içeride.",
      heading: "Giriş kodun",
      paragraphs: ["AhoyBoat'ta devam etmek için bu kodu gir ya da aşağıdaki düğmeye tıkla."],
      code: TOKEN,
      button: { label: "Giriş yap", url: URL_STAND_IN },
      notes: ["Kod ve bağlantı kısa bir süre geçerlidir ve yalnızca bir kez kullanılabilir.", IGNORE],
      footer: FOOTER,
    },
  },
  {
    file: "reset-password.html",
    supabase: "Reset password",
    body: {
      subject: "AhoyBoat şifreni sıfırla",
      preheader: "Yeni şifre belirleme bağlantın içeride.",
      heading: "Şifreni sıfırla",
      paragraphs: ["AhoyBoat hesabın için şifre sıfırlama isteği aldık. Yeni şifreni belirlemek için aşağıdaki düğmeye tıkla."],
      button: { label: "Yeni şifre belirle", url: URL_STAND_IN },
      notes: ["Bağlantı kısa bir süre geçerlidir ve yalnızca bir kez kullanılabilir.", IGNORE],
      footer: FOOTER,
    },
  },
  {
    file: "reauthentication.html",
    supabase: "Reauthentication",
    body: {
      subject: "AhoyBoat doğrulama kodun",
      preheader: "Doğrulama kodun içeride.",
      heading: "Doğrulama kodun",
      paragraphs: ["Hesabında önemli bir değişikliği onaylamak için bu kodu gir."],
      code: TOKEN,
      notes: [IGNORE],
      footer: FOOTER,
    },
  },
];

const outDir = resolve(dirname(fileURLToPath(import.meta.url)), "../../../supabase/email-templates");
mkdirSync(outDir, { recursive: true });
for (const template of templates) {
  const mail = renderEmail(template.body);
  const markup = mail.html.split(URL_STAND_IN).join("{{ .ConfirmationURL }}");
  writeFileSync(resolve(outDir, template.file), `${markup}\n`);
  console.log(`${template.supabase.padEnd(19)} subject: ${mail.subject.padEnd(24)} → supabase/email-templates/${template.file}`);
}
