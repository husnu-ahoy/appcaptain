import { html, safeHref } from "../html.js";
import { renderEmail, type RenderedEmail } from "../layout.js";
import { adminUrl, captainUrl, webUrl } from "../links.js";
import { hello, reference } from "./format.js";

/**
 * E-mails sent by the admin modules (written by Mustafa Selim Özer, moved to
 * the shared layout on 2026-11-30 with the user's approval). Every value from
 * a user, captain or admin is escaped by the layout.
 */

const CAPTAIN_FOOTER = "Bu e-postayı Ahoy'daki kaptan hesabınla ilgili olduğu için aldın.";

export function boatRejected(opts: { boatTitle: string; reason: string }): RenderedEmail {
  return renderEmail({
    subject: `İlanın onaylanmadı: ${opts.boatTitle}`,
    heading: "İlanın onaylanmadı",
    greeting: "Merhaba kaptan,",
    paragraphs: [
      `${opts.boatTitle} ilanını inceledik ve şu an yayına alamıyoruz.`,
      "Aşağıdaki gerekçeye göre ilanını düzenleyip yeniden incelemeye gönderebilirsin.",
    ],
    quote: { label: "Gerekçe", text: opts.reason },
    button: { label: "İlanlarım", url: captainUrl("/teknelerim") },
    footer: CAPTAIN_FOOTER,
  });
}

export function boatApproved(opts: { boatTitle: string }): RenderedEmail {
  return renderEmail({
    subject: `İlanın yayında: ${opts.boatTitle}`,
    heading: "İlanın yayında",
    greeting: "Merhaba kaptan,",
    paragraphs: [`${opts.boatTitle} ilanını inceledik ve onayladık. İlanın artık yayında; misafirler rezervasyon talebi gönderebilir.`],
    button: { label: "İlanlarım", url: captainUrl("/teknelerim") },
    footer: CAPTAIN_FOOTER,
  });
}

export function moderatorNewListing(opts: {
  boatId: string;
  boatTitle: string | null;
  ownerEmail: string | null;
  ownerName: string | null;
}): RenderedEmail {
  const title = opts.boatTitle || "(isimsiz)";
  return renderEmail({
    subject: `İncelenecek yeni ilan: ${title}`,
    heading: "Yeni ilan incelemede",
    paragraphs: ["Aşağıdaki ilan incelemeye gönderildi."],
    details: [
      { label: "İlan", value: title },
      { label: "Kaptan", value: opts.ownerName || "—" },
      { label: "E-posta", value: opts.ownerEmail || "—" },
      { label: "İlan ID", value: opts.boatId },
    ],
    button: { label: "Admin panelinde aç", url: adminUrl(`/boats/${encodeURIComponent(opts.boatId)}`) },
    footer: "Bu e-postayı Ahoy admin hesabın olduğu için aldın.",
  });
}

/**
 * Customers sign in with Supabase on the web, so a reset sent by an admin
 * points them to the web's own "Şifremi unuttum" flow instead of a token link
 * no page could use.
 */
export function guestPasswordReset(opts: { name: string | null }): RenderedEmail {
  return renderEmail({
    subject: "Şifreni sıfırla – Ahoy",
    heading: "Şifreni sıfırla",
    greeting: hello(opts.name),
    paragraphs: [
      "Ahoy destek ekibi hesabın için şifre sıfırlama başlattı.",
      "Ahoy'a gidip Giriş yap'a tıkla, açılan pencerede Şifremi unuttum'u seç ve e-posta adresini yaz. Yeni şifre belirleme bağlantısını hemen e-postana göndereceğiz.",
    ],
    button: { label: "Ahoy'a git", url: webUrl("/hesabim") },
    notes: ["Bu isteği beklemiyorsan bu e-postayı yok sayabilirsin; şifren değişmez."],
    footer: "Bu e-postayı Ahoy hesabının güvenliğiyle ilgili olduğu için aldın.",
  });
}

export function ownerWarning(opts: { name: string | null; message: string; audience?: "captain" | "guest" }): RenderedEmail {
  return renderEmail({
    subject: "Hesabınla ilgili önemli bir bildirim – Ahoy",
    heading: "Hesabınla ilgili bir uyarı",
    greeting: opts.audience === "guest" ? hello(opts.name) : hello(opts.name, "kaptan"),
    paragraphs: ["Ahoy ekibi hesabınla ilgili aşağıdaki uyarıyı iletiyor:"],
    quote: { text: opts.message },
    notes: ["Sorun için bu e-postayı yanıtlayarak destek ekibimize yazabilirsin."],
    footer: opts.audience === "guest" ? "Bu e-postayı Ahoy hesabınla ilgili olduğu için aldın." : CAPTAIN_FOOTER,
  });
}

export function broadcast(opts: { name: string | null; subject: string; body: string; trackingUrl?: string }): RenderedEmail {
  const href = opts.trackingUrl ? safeHref(opts.trackingUrl) : "#";
  return renderEmail({
    subject: opts.subject,
    heading: opts.subject,
    greeting: opts.name ? hello(opts.name) : undefined,
    paragraphs: opts.body.split(/\n\s*\n/).map((paragraph) => paragraph.trim()).filter(Boolean),
    footer: "Bu duyuruyu Ahoy hesabın olduğu için aldın.",
    trailer: href === "#" ? undefined : html`<img src="${href}" width="1" height="1" alt="" style="display:block;border:0;width:1px;height:1px;">`,
  });
}

export function ticketReply(opts: { name: string | null; subject: string; ticketId: string; body: string }): RenderedEmail {
  return renderEmail({
    subject: `Re: ${opts.subject} [${reference(opts.ticketId)}]`,
    heading: "Destek talebine yanıt geldi",
    greeting: hello(opts.name),
    paragraphs: ["Destek ekibimiz talebine yanıt verdi:"],
    quote: { label: `Talep ${reference(opts.ticketId)}`, text: opts.body },
    notes: ["Bu e-postayı yanıtlayarak destek ekibimize yazabilirsin."],
    footer: "Bu e-postayı Ahoy'daki destek talebinle ilgili olduğu için aldın.",
  });
}

/**
 * Anyone can open a ticket for any address, so this confirmation carries no
 * text from the form (no name, no subject): it cannot be used to send someone
 * a message through Ahoy.
 */
export function ticketConfirmation(opts: { ticketId: string }): RenderedEmail {
  return renderEmail({
    subject: `Destek talebin alındı [${reference(opts.ticketId)}]`,
    heading: "Destek talebin alındı",
    paragraphs: ["Talebini aldık; destek ekibimiz en kısa sürede yanıtlayacak."],
    details: [{ label: "Talep no", value: reference(opts.ticketId) }],
    notes: ["Bu talebi sen oluşturmadıysan bu e-postayı yok sayabilirsin."],
    footer: "Bu e-postayı bu adres için Ahoy'da bir destek talebi açıldığı için aldın.",
  });
}
