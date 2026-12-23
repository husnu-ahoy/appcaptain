import { renderEmail, type RenderedEmail } from "../layout.js";
import { captainUrl, webUrl } from "../links.js";
import { RENTAL_TYPE_LABEL, bookingWhen, bookingWhenShort, hello, money, reference } from "./format.js";

/** What every booking e-mail needs, loaded once by the notifier. */
export interface BookingMailData {
  id: string;
  boatTitle: string;
  guestName: string;
  guestCount: number;
  rentalType: string;
  startDate: Date;
  endDate: Date;
  startTime: string | null;
  endTime: string | null;
  totalPrice: number | null;
  currency: string;
  message: string | null;
  rejectionNote: string | null;
  captainName: string | null;
}

function details(b: BookingMailData, opts: { withGuest?: boolean; priceLabel: string }) {
  const rows = [
    ...(opts.withGuest ? [{ label: "Misafir", value: b.guestName }] : []),
    { label: "Tekne", value: b.boatTitle },
    { label: "Tarih", value: bookingWhen(b) },
    { label: "Kiralama", value: RENTAL_TYPE_LABEL[b.rentalType] ?? b.rentalType },
    { label: "Kişi", value: String(b.guestCount) },
  ];
  const price = money(b.totalPrice, b.currency);
  if (price) rows.push({ label: opts.priceLabel, value: price });
  rows.push({ label: "Talep no", value: reference(b.id) });
  return rows;
}

const GUEST_FOOTER = "Bu e-postayı Ahoy'daki rezervasyon talebinle ilgili olduğu için aldın.";
const CAPTAIN_FOOTER = "Bu e-postayı Ahoy'daki teknenle ilgili bir rezervasyon için aldın.";

export function guestRequestReceived(b: BookingMailData): RenderedEmail {
  return renderEmail({
    subject: `Talebin alındı: ${b.boatTitle}`,
    preheader: "Kaptan talebini inceliyor; yanıt gelince sana haber vereceğiz.",
    heading: "Rezervasyon talebin kaptana iletildi",
    greeting: hello(b.guestName),
    paragraphs: [
      `${b.boatTitle} için gönderdiğin talebi aldık ve kaptana ilettik. Kaptan talebini onayladığında ya da reddettiğinde sana e-posta göndereceğiz.`,
      "Bu aşamada hiçbir ödeme alınmadı. Ödeme, kaptan talebi onayladıktan sonra yapılır.",
    ],
    details: details(b, { priceLabel: "Tahmini tutar" }),
    quote: b.message ? { label: "Kaptana notun", text: b.message } : undefined,
    button: { label: "Rezervasyonlarım", url: webUrl("/rezervasyonlarim") },
    notes: ["Kaptanın bir sorusu olursa Mesajlarım bölümünden sana yazar; yanıtını oradan verebilirsin."],
    footer: GUEST_FOOTER,
  });
}

export function captainNewRequest(b: BookingMailData): RenderedEmail {
  return renderEmail({
    subject: `Yeni rezervasyon talebi: ${b.boatTitle} (${bookingWhenShort(b)})`,
    preheader: `${b.guestName}, ${b.guestCount} kişi için talep gönderdi.`,
    heading: "Yeni bir rezervasyon talebin var",
    greeting: hello(b.captainName, "kaptan"),
    paragraphs: [
      `${b.guestName}, ${b.boatTitle} için rezervasyon talebi gönderdi. Talebi kaptan panelinden onaylayabilir ya da reddedebilirsin.`,
      "Hızlı yanıt, misafirin planını kesinleştirmesini kolaylaştırır.",
    ],
    details: details(b, { withGuest: true, priceLabel: "Tahmini tutar" }),
    quote: b.message ? { label: "Misafirin notu", text: b.message } : undefined,
    button: { label: "Talebi incele", url: captainUrl("/rezervasyonlar") },
    footer: CAPTAIN_FOOTER,
  });
}

export function guestApproved(b: BookingMailData): RenderedEmail {
  return renderEmail({
    subject: `Rezervasyonun onaylandı: ${b.boatTitle}`,
    preheader: `${bookingWhenShort(b)} için kaptan talebini onayladı.`,
    heading: "Rezervasyonun onaylandı",
    greeting: hello(b.guestName),
    paragraphs: [
      `Kaptan, ${b.boatTitle} için gönderdiğin rezervasyon talebini onayladı.`,
      "Ödeme ve buluşma ayrıntıları için kaptan seninle iletişime geçecek. Sorularını Mesajlarım bölümünden kaptana yazabilirsin.",
    ],
    details: details(b, { priceLabel: "Toplam tutar" }),
    button: { label: "Rezervasyonu gör", url: webUrl("/rezervasyonlarim") },
    notes: ["Planın değişirse en kısa sürede kaptana ya da destek ekibimize haber ver."],
    footer: GUEST_FOOTER,
  });
}

export function guestRejected(b: BookingMailData): RenderedEmail {
  return renderEmail({
    subject: `Talebin onaylanmadı: ${b.boatTitle}`,
    preheader: "Bu talep için hiçbir ödeme alınmadı.",
    heading: "Rezervasyon talebin onaylanmadı",
    greeting: hello(b.guestName),
    paragraphs: [
      `Üzgünüz, kaptan ${b.boatTitle} için ${bookingWhen(b)} tarihli talebini onaylayamadı.`,
      "Bu talep için hiçbir ödeme alınmadı. Aynı tarihler için başka teknelere göz atabilirsin.",
    ],
    quote: b.rejectionNote ? { label: "Kaptanın notu", text: b.rejectionNote } : undefined,
    button: { label: "Diğer teknelere bak", url: webUrl("/tekne-kiralama") },
    footer: GUEST_FOOTER,
  });
}

/** Cancelled by Ahoy. The admin's note is internal ("İptal Notu" in the admin panel), so it is not quoted. */
export function guestCancelled(b: BookingMailData): RenderedEmail {
  return renderEmail({
    subject: `Rezervasyonun iptal edildi: ${b.boatTitle}`,
    preheader: `${bookingWhenShort(b)} tarihli rezervasyonun iptal edildi.`,
    heading: "Rezervasyonun iptal edildi",
    greeting: hello(b.guestName),
    paragraphs: [
      `${b.boatTitle} için ${bookingWhen(b)} tarihli rezervasyonun iptal edildi.`,
      "Bir sorunun olursa bu e-postayı yanıtlayarak destek ekibimize yazabilirsin.",
    ],
    details: [{ label: "Talep no", value: reference(b.id) }],
    button: { label: "Diğer teknelere bak", url: webUrl("/tekne-kiralama") },
    footer: GUEST_FOOTER,
  });
}

export function captainCancelled(b: BookingMailData): RenderedEmail {
  return renderEmail({
    subject: `Rezervasyon iptal edildi: ${b.boatTitle} (${bookingWhenShort(b)})`,
    heading: "Bir rezervasyon iptal edildi",
    greeting: hello(b.captainName, "kaptan"),
    paragraphs: [`${b.guestName} adına ${bookingWhen(b)} tarihli ${b.boatTitle} rezervasyonu Ahoy tarafından iptal edildi.`],
    details: [{ label: "Talep no", value: reference(b.id) }],
    button: { label: "Rezervasyonlar", url: captainUrl("/rezervasyonlar") },
    footer: CAPTAIN_FOOTER,
  });
}
