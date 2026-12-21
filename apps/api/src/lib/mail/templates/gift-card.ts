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
    heading: "Yeni hediye kartı talebi",
    paragraphs: [
      "Web sitesinden bir hediye kartı talebi geldi. Ödeme bağlantısını ve kart kodunu gönderene sen ilet; site para tahsil etmedi.",
    ],
    details: [
      { label: "Tutar", value: money(r.amount, "TRY") ?? `${r.amount} TL` },
      ...(r.design ? [{ label: "Kart tasarımı", value: r.design }] : []),
      { label: "Alıcı", value: r.recipientName },
      { label: "Alıcının e-postası", value: r.recipientEmail ?? "Yazılmadı: kodu gönderene ilet" },
      { label: "Gönderen", value: r.senderName },
      { label: "Gönderenin e-postası", value: r.senderEmail },
      ...(r.senderPhone ? [{ label: "Telefon", value: r.senderPhone }] : []),
      { label: "Talep no", value: reference(r.ticketId) },
    ],
    ...(r.message ? { quote: { label: "Karttaki mesaj", text: r.message } } : {}),
    button: { label: "Destek talepleri", url: adminUrl("/support") },
    footer: "Bu e-postayı Ahoy ekibine gelen hediye kartı talepleri için aldın.",
  });
}

/**
 * To the person who filled the form. Fixed text only: nothing a visitor typed
 * (names, message) goes into it, so the form cannot mail arbitrary text to any address.
 */
export function giftCardRequestReceived(opts: { ticketId: string; amount: number }): RenderedEmail {
  return renderEmail({
    subject: `Hediye kartı talebin alındı [${reference(opts.ticketId)}]`,
    heading: "Hediye kartı talebin alındı",
    greeting: hello(null),
    paragraphs: [
      "Talebini aldık. Ahoy ekibi ödeme adımını ve hediye kartı kodunu e-postayla sana iletecek.",
      "Ödeme tamamlanmadan kart kodu oluşturulmaz; bu e-posta bir ödeme ya da kart değildir.",
    ],
    details: [
      { label: "Tutar", value: money(opts.amount, "TRY") ?? `${opts.amount} TL` },
      { label: "Talep no", value: reference(opts.ticketId) },
    ],
    button: { label: "Hediye kartı", url: webUrl("/hediye-karti") },
    notes: ["Bu talebi sen oluşturmadıysan bu e-postayı yok sayabilirsin."],
    footer: "Bu e-postayı bu adres için Ahoy'da bir hediye kartı talebi oluşturulduğu için aldın.",
  });
}
