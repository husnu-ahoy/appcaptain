import { html, safeHref } from "../html.js";
import { renderEmail, type RenderedEmail } from "../layout.js";
import { adminUrl, captainUrl, webUrl } from "../links.js";
import { hello, reference } from "./format.js";

/**
 * E-mails sent by the admin modules (written by Mustafa Selim Özer, moved to
 * the shared layout on 2026-11-30 with the user's approval). Every value from
 * a user, captain or admin is escaped by the layout.
 */

const CAPTAIN_FOOTER = "Bu e-postayı AhoyBoat'taki kaptan hesabınla ilgili olduğu için aldın.";

export function boatRejected(opts: { boatTitle: string; reason: string; photoUrl?: string | null }): RenderedEmail {
  return renderEmail({
    subject: `İlanın onaylanmadı: ${opts.boatTitle}`,
    side: "Kaptan",
    heading: "İlanın onaylanmadı",
    greeting: "Merhaba kaptan,",
    paragraphs: [
      `${opts.boatTitle} ilanını inceledik ve şu an yayına alamıyoruz. Aşağıdaki gerekçeye göre düzenleyip yeniden incelemeye gönderebilirsin.`,
    ],
    card: { label: "İlan", title: opts.boatTitle, photoUrl: opts.photoUrl },
    quote: { label: "Gerekçe", text: opts.reason },
    button: { label: "İlanını düzenle", url: captainUrl("/teknelerim") },
    footer: CAPTAIN_FOOTER,
  });
}

export function boatApproved(opts: { boatTitle: string; boatId?: string; photoUrl?: string | null }): RenderedEmail {
  return renderEmail({
    subject: `İlanın yayında: ${opts.boatTitle}`,
    side: "Kaptan",
    art: "happy",
    heading: "İlanın yayında",
    greeting: "Merhaba kaptan,",
    paragraphs: [`${opts.boatTitle} ilanını inceledik ve onayladık. İlanın artık yayında; misafirler rezervasyon talebi gönderebilir.`],
    card: { label: "İlan", title: opts.boatTitle, photoUrl: opts.photoUrl },
    button: opts.boatId
      ? { label: "İlanını sitede gör", url: webUrl(`/listing/${encodeURIComponent(opts.boatId)}`) }
      : { label: "İlanlarım", url: captainUrl("/teknelerim") },
    ...(opts.boatId ? { secondary: { label: "İlanlarım", url: captainUrl("/teknelerim") } } : {}),
    footer: CAPTAIN_FOOTER,
  });
}

export function moderatorNewListing(opts: {
  boatId: string;
  boatTitle: string | null;
  ownerEmail: string | null;
  ownerName: string | null;
  photoUrl?: string | null;
}): RenderedEmail {
  const title = opts.boatTitle || "(isimsiz)";
  return renderEmail({
    subject: `İncelenecek yeni ilan: ${title}`,
    side: "Ekip",
    heading: "Yeni ilan incelemede",
    paragraphs: ["Aşağıdaki ilan incelemeye gönderildi."],
    card: { label: "İlan", title, photoUrl: opts.photoUrl },
    details: [
      { icon: "captain", label: "Kaptan", value: opts.ownerName || "—" },
      { icon: "mail", label: "E-posta", value: opts.ownerEmail || "—" },
      { icon: "ref", label: "İlan ID", value: opts.boatId },
    ],
    button: { label: "İlanı incele", url: adminUrl(`/boats/${encodeURIComponent(opts.boatId)}`) },
    footer: "Bu e-postayı AhoyBoat admin hesabın olduğu için aldın.",
  });
}

/**
 * Customers sign in with Supabase on the web, so a reset sent by an admin
 * points them to the web's own "Şifremi unuttum" flow instead of a token link
 * no page could use.
 */
export function guestPasswordReset(opts: { name: string | null }): RenderedEmail {
  return renderEmail({
    subject: "Şifreni sıfırla – AhoyBoat",
    heading: "Şifreni sıfırla",
    greeting: hello(opts.name),
    paragraphs: [
      "AhoyBoat destek ekibi hesabın için şifre sıfırlama başlattı.",
      "AhoyBoat'a gidip Giriş yap'a tıkla, açılan pencerede Şifremi unuttum'u seç ve e-posta adresini yaz. Yeni şifre belirleme bağlantısını hemen e-postana göndereceğiz.",
    ],
    button: { label: "AhoyBoat'a git", url: webUrl("/hesabim") },
    notes: ["Bu isteği beklemiyorsan bu e-postayı yok sayabilirsin; şifren değişmez."],
    footer: "Bu e-postayı AhoyBoat hesabının güvenliğiyle ilgili olduğu için aldın.",
  });
}

export function ownerWarning(opts: { name: string | null; message: string; audience?: "captain" | "guest" }): RenderedEmail {
  return renderEmail({
    subject: "Hesabınla ilgili önemli bir bildirim – AhoyBoat",
    ...(opts.audience === "guest" ? {} : { side: "Kaptan" as const }),
    heading: "Hesabınla ilgili bir uyarı",
    greeting: opts.audience === "guest" ? hello(opts.name) : hello(opts.name, "kaptan"),
    paragraphs: ["AhoyBoat ekibi hesabınla ilgili aşağıdaki uyarıyı iletiyor:"],
    quote: { text: opts.message },
    notes: ["Sorun için bu e-postayı yanıtlayarak destek ekibimize yazabilirsin."],
    footer: opts.audience === "guest" ? "Bu e-postayı AhoyBoat hesabınla ilgili olduğu için aldın." : CAPTAIN_FOOTER,
  });
}

export function broadcast(opts: { name: string | null; subject: string; body: string; trackingUrl?: string }): RenderedEmail {
  const href = opts.trackingUrl ? safeHref(opts.trackingUrl) : "#";
  return renderEmail({
    subject: opts.subject,
    heading: opts.subject,
    greeting: opts.name ? hello(opts.name) : undefined,
    paragraphs: opts.body.split(/\n\s*\n/).map((paragraph) => paragraph.trim()).filter(Boolean),
    footer: "Bu duyuruyu AhoyBoat hesabın olduğu için aldın.",
    trailer: href === "#" ? undefined : html`<img src="${href}" width="1" height="1" alt="" style="display:block;border:0;width:1px;height:1px;">`,
  });
}

export function ticketReply(opts: { name: string | null; subject: string; ticketId: string; body: string }): RenderedEmail {
  return renderEmail({
    subject: `Re: ${opts.subject} [${reference(opts.ticketId)}]`,
    art: "help",
    heading: "Destek talebine yanıt geldi",
    greeting: hello(opts.name),
    paragraphs: ["Destek ekibimiz talebine yanıt verdi:"],
    quote: { label: `Talep ${reference(opts.ticketId)}`, text: opts.body },
    notes: ["Bu e-postayı yanıtlayarak destek ekibimize yazabilirsin."],
    footer: "Bu e-postayı AhoyBoat'taki destek talebinle ilgili olduğu için aldın.",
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
    art: "help",
    heading: "Destek talebin alındı",
    paragraphs: ["Talebini aldık; destek ekibimiz en kısa sürede yanıtlayacak."],
    details: [{ icon: "ref", label: "Talep no", value: reference(opts.ticketId) }],
    notes: ["Bu talebi sen oluşturmadıysan bu e-postayı yok sayabilirsin."],
    footer: "Bu e-postayı bu adres için AhoyBoat'ta bir destek talebi açıldığı için aldın.",
  });
}
