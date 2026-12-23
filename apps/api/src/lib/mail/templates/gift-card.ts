import { renderEmail, type RenderedEmail } from "../layout.js";
import { adminUrl, webUrl } from "../links.js";
import { hello, money, reference } from "./format.js";

/** What the team needs to prepare a gift card by hand. */
export interface GiftCardRequestMail {
  ticketId: string;
  amount: number;
  /** Chosen card look ("Koylar", …); null when the form sent none. */
  design?: string | null;
  recipientName: string;
  recipientEmail: string | null;
  senderName: string;
  senderEmail: string;
  senderPhone: string | null;
  message: string | null;
}

/** To the Ahoy team: every value is escaped by the layout. */
export function giftCardRequestForTeam(r: GiftCardRequestMail): RenderedEmail {
  return renderEmail({
    subject: `Hediye kartı talebi: ${money(r.amount, "TRY")} [${reference(r.ticketId)}]`,
    side: "Ekip",
    heading: "Yeni hediye kartı talebi",
    paragraphs: [
      "Web sitesinden bir hediye kartı talebi geldi. Ödeme bağlantısını ve kart kodunu gönderene sen ilet; site para tahsil etmedi.",
    ],
    details: [
      { icon: "gift", label: "Tutar", value: money(r.amount, "TRY") ?? `${r.amount} TL` },
      ...(r.design ? [{ icon: "tag" as const, label: "Kart tasarımı", value: r.design }] : []),
      { icon: "user", label: "Alıcı", value: r.recipientName },
      { icon: "mail", label: "Alıcının e-postası", value: r.recipientEmail ?? "Yazılmadı: kodu gönderene ilet" },
      { icon: "user", label: "Gönderen", value: r.senderName },
      { icon: "mail", label: "Gönderenin e-postası", value: r.senderEmail },
      ...(r.senderPhone ? [{ icon: "phone" as const, label: "Telefon", value: r.senderPhone }] : []),
      { icon: "ref", label: "Talep no", value: reference(r.ticketId) },
    ],
    ...(r.message ? { quote: { label: "Karttaki mesaj", text: r.message } } : {}),
    button: { label: "Destek talepleri", url: adminUrl("/support") },
    footer: "Bu e-postayı AhoyBoat ekibine gelen hediye kartı talepleri için aldın.",
  });
}

/**
 * To the person who filled the form. Fixed text only: nothing a visitor typed
 * (names, message) goes into it, so the form cannot mail arbitrary text to any address.
 */
export function giftCardRequestReceived(opts: { ticketId: string; amount: number }): RenderedEmail {
  return renderEmail({
    subject: `Hediye kartı talebin alındı [${reference(opts.ticketId)}]`,
    art: "wave",
    heading: "Hediye kartı talebin alındı",
    greeting: hello(null),
    paragraphs: [
      "Talebini aldık. AhoyBoat ekibi ödeme adımını ve hediye kartı kodunu e-postayla sana iletecek.",
      "Ödeme tamamlanmadan kart kodu oluşturulmaz; bu e-posta bir ödeme ya da kart değildir.",
    ],
    details: [
      { icon: "gift", label: "Tutar", value: money(opts.amount, "TRY") ?? `${opts.amount} TL` },
      { icon: "ref", label: "Talep no", value: reference(opts.ticketId) },
    ],
    button: { label: "Hediye kartı sayfası", url: webUrl("/hediye-karti") },
    notes: ["Bu talebi sen oluşturmadıysan bu e-postayı yok sayabilirsin."],
    footer: "Bu e-postayı bu adres için AhoyBoat'ta bir hediye kartı talebi oluşturulduğu için aldın.",
  });
}
