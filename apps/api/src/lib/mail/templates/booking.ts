import { renderEmail, type EmailBody, type MailRow, type RenderedEmail } from "../layout.js";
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
  photoUrl?: string | null;
  /** "Add to Google Calendar" link, for a guest whose invitation did not arrive. */
  calendarUrl?: string | null;
}

/** The booking as one card: boat photo and name, then what, when and how much. */
function bookingCard(b: BookingMailData, opts: { withGuest?: boolean; priceLabel: string }): Pick<EmailBody, "card" | "details" | "total"> {
  const price = money(b.totalPrice, b.currency);
  const rows: MailRow[] = [
    ...(opts.withGuest ? [{ icon: "user", label: "Misafir", value: b.guestName } as const] : []),
    { icon: "date", label: "Tarih", value: bookingWhen(b) },
    { icon: "boat", label: "Kiralama", value: RENTAL_TYPE_LABEL[b.rentalType] ?? b.rentalType },
    { icon: "guests", label: "Kişi", value: String(b.guestCount) },
    { icon: "ref", label: "Talep no", value: reference(b.id) },
  ];
  return {
    card: { label: "Tekne", title: b.boatTitle, photoUrl: b.photoUrl },
    details: rows,
    ...(price ? { total: { label: opts.priceLabel, value: price } } : {}),
  };
}

/** For cancelled and declined bookings: just the boat, the day and the reference. */
function shortCard(b: BookingMailData): Pick<EmailBody, "card" | "details"> {
  return {
    card: { label: "Tekne", title: b.boatTitle },
    details: [
      { icon: "date", label: "Tarih", value: bookingWhen(b) },
      { icon: "ref", label: "Talep no", value: reference(b.id) },
    ],
  };
}

const GUEST_FOOTER = "Bu e-postayı AhoyBoat'taki rezervasyon talebinle ilgili olduğu için aldın.";
const CAPTAIN_FOOTER = "Bu e-postayı AhoyBoat'taki teknenle ilgili bir rezervasyon için aldın.";

export function guestRequestReceived(b: BookingMailData): RenderedEmail {
  return renderEmail({
    subject: `Talebin alındı: ${b.boatTitle}`,
    preheader: "Kaptan talebini inceliyor; yanıt gelince sana haber vereceğiz.",
    art: "wave",
    heading: "Rezervasyon talebin kaptana iletildi",
    greeting: hello(b.guestName),
    paragraphs: [
      `${b.boatTitle} için gönderdiğin talebi aldık ve kaptana ilettik. Bu aşamada hiçbir ödeme alınmadı.`,
    ],
    ...bookingCard(b, { priceLabel: "Tahmini tutar" }),
    quote: b.message ? { label: "Kaptana notun", text: b.message } : undefined,
    steps: {
      title: "Sırada ne var?",
      items: [
        { icon: "time", text: "Kaptan talebini inceler. Onayladığında ya da reddettiğinde sana e-posta göndeririz." },
        { icon: "chat", text: "Kaptanın bir sorusu olursa Mesajlarım bölümünden sana yazar; yanıtını oradan verebilirsin." },
        { icon: "pay", text: "Ödeme, kaptan talebi onayladıktan sonra yapılır." },
      ],
    },
    button: { label: "Talebimi gör", url: webUrl("/rezervasyonlarim") },
    footer: GUEST_FOOTER,
  });
}

export function captainNewRequest(b: BookingMailData): RenderedEmail {
  return renderEmail({
    subject: `Yeni rezervasyon talebi: ${b.boatTitle} (${bookingWhenShort(b)})`,
    preheader: `${b.guestName}, ${b.guestCount} kişi için talep gönderdi.`,
    side: "Kaptan",
    heading: "Yeni bir rezervasyon talebin var",
    greeting: hello(b.captainName, "kaptan"),
    paragraphs: [
      `${b.guestName}, ${b.boatTitle} için rezervasyon talebi gönderdi. Talebi kaptan panelinden onaylayabilir ya da reddedebilirsin. Hızlı yanıt, misafirin planını kesinleştirmesini kolaylaştırır.`,
    ],
    ...bookingCard(b, { withGuest: true, priceLabel: "Tahmini tutar" }),
    quote: b.message ? { label: "Misafirin notu", text: b.message } : undefined,
    button: { label: "Talebi incele", url: captainUrl("/rezervasyonlar") },
    secondary: { label: "Mesajlar", url: captainUrl("/mesajlar") },
    footer: CAPTAIN_FOOTER,
  });
}

export function guestApproved(b: BookingMailData): RenderedEmail {
  return renderEmail({
    subject: `Rezervasyonun onaylandı: ${b.boatTitle}`,
    preheader: `${bookingWhenShort(b)} için kaptan talebini onayladı.`,
    art: "happy",
    heading: "Rezervasyonun onaylandı",
    greeting: hello(b.guestName),
    paragraphs: [
      `Kaptan, ${b.boatTitle} için gönderdiğin rezervasyon talebini onayladı.`,
    ],
    ...bookingCard(b, { priceLabel: "Toplam tutar" }),
    steps: {
      title: "Sırada ne var?",
      items: [
        { icon: "pay", text: "Kaptan, ödeme ve buluşma ayrıntıları için seninle iletişime geçer." },
        { icon: "chat", text: "Sorularını Mesajlarım bölümünden kaptana yazabilirsin." },
        { icon: "edit", text: "Planın değişirse en kısa sürede kaptana ya da destek ekibimize haber ver." },
      ],
    },
    button: { label: "Rezervasyonu gör", url: webUrl("/rezervasyonlarim") },
    secondary: { label: "Kaptana yaz", url: webUrl("/mesajlarim") },
    link: b.calendarUrl ? { text: "Takviminde görmüyorsan:", label: "Google Takvim'e ekle", url: b.calendarUrl } : undefined,
    footer: GUEST_FOOTER,
  });
}

export function guestRejected(b: BookingMailData): RenderedEmail {
  return renderEmail({
    subject: `Talebin onaylanmadı: ${b.boatTitle}`,
    preheader: "Bu talep için hiçbir ödeme alınmadı.",
    art: "sad",
    heading: "Rezervasyon talebin onaylanmadı",
    greeting: hello(b.guestName),
    paragraphs: [
      `Üzgünüz, kaptan ${b.boatTitle} için gönderdiğin talebi onaylayamadı. Bu talep için hiçbir ödeme alınmadı.`,
      "Aynı tarihler için başka teknelere göz atabilirsin.",
    ],
    ...shortCard(b),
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
    art: "sad",
    heading: "Rezervasyonun iptal edildi",
    greeting: hello(b.guestName),
    paragraphs: [
      `${b.boatTitle} için ${bookingWhenShort(b)} tarihli rezervasyonun iptal edildi. Bir sorunun olursa bu e-postayı yanıtlayarak destek ekibimize yazabilirsin.`,
    ],
    ...shortCard(b),
    button: { label: "Diğer teknelere bak", url: webUrl("/tekne-kiralama") },
    footer: GUEST_FOOTER,
  });
}

export function captainCancelled(b: BookingMailData): RenderedEmail {
  return renderEmail({
    subject: `Rezervasyon iptal edildi: ${b.boatTitle} (${bookingWhenShort(b)})`,
    side: "Kaptan",
    heading: "Bir rezervasyon iptal edildi",
    greeting: hello(b.captainName, "kaptan"),
    paragraphs: [`${b.guestName} adına yapılan rezervasyon AhoyBoat tarafından iptal edildi.`],
    ...shortCard(b),
    button: { label: "Rezervasyonlarım", url: captainUrl("/rezervasyonlar") },
    footer: CAPTAIN_FOOTER,
  });
}
