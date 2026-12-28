import { BOOKING_ANSWER_HOURS, USUAL_ANSWER_HOURS } from "@ahoy/shared";
import { renderEmail, type EmailBody, type MailContact, type MailRow, type RenderedEmail } from "../layout.js";
import { adminUrl, captainUrl, webUrl } from "../links.js";
import { RENTAL_TYPE_LABEL, bookingWhen, bookingWhenShort, deadline, hello, money, reference } from "./format.js";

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
  /** What the guest saw when sending the request. */
  estimatedPrice: number | null;
  /** Answer deadline of a request or an offer. */
  respondBy: Date | null;
  closedBy: string | null;
  /** The booking's own page: signed, for the guest's e-mails only. */
  trackingUrl: string;
  currency: string;
  message: string | null;
  rejectionNote: string | null;
  captainName: string | null;
  /**
   * How the two sides reach each other. Only the e-mails of a booking that
   * stands may show them (guestApproved, captainApproved, captainOfferAccepted):
   * before that neither side is handed the other's phone or address.
   */
  guestContact?: BookingContact;
  captainContact?: BookingContact;
  photoUrl?: string | null;
  /** "Add to Google Calendar" link, for a guest whose invitation did not arrive. */
  calendarUrl?: string | null;
}

export interface BookingContact {
  phone: string | null;
  email: string | null;
}

/** The captain's card in the guest's e-mail. */
function captainCard(b: BookingMailData): MailContact | undefined {
  if (!b.captainContact) return undefined;
  return {
    title: "Kaptanının iletişim bilgileri",
    name: b.captainName,
    ...b.captainContact,
    note: "Tur öncesinde bir şey sormak istersen kaptanına doğrudan ulaşabilirsin.",
  };
}

/** The guest's card in the captain's e-mail. */
function guestCard(b: BookingMailData): MailContact | undefined {
  if (!b.guestContact) return undefined;
  return {
    title: "Misafirinin iletişim bilgileri",
    name: b.guestName,
    ...b.guestContact,
    note: "Bu bilgileri yalnızca bu rezervasyon için kullan.",
  };
}

/** The booking as one card: boat photo and name, then what, when and how much. */
function bookingCard(b: BookingMailData, opts: { withGuest?: boolean; priceLabel: string; price?: number | null }): Pick<EmailBody, "card" | "details" | "total"> {
  const price = money(opts.price === undefined ? b.totalPrice : opts.price, b.currency);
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

const LINK_NOTE = "Bu bağlantı rezervasyonuna özeldir ve giriş yapmadan açılır; başkasıyla paylaşma.";
const GUEST_FOOTER = "Bu e-postayı AhoyBoat'taki rezervasyon talebinle ilgili olduğu için aldın.";
const CAPTAIN_FOOTER = "Bu e-postayı AhoyBoat'taki teknenle ilgili bir rezervasyon için aldın.";

/** A guest without an account is about to send a request. The code is not in the subject: lock screens show subjects. */
export function bookingEmailCode(opts: { code: string; validMinutes: number }): RenderedEmail {
  return renderEmail({
    subject: "Rezervasyon doğrulama kodun – AhoyBoat",
    preheader: "Talebini kaptana göndermek için kodun içeride.",
    heading: "E-posta adresini doğrula",
    greeting: "Merhaba,",
    paragraphs: ["Rezervasyon talebini kaptana göndermek için bu kodu açık olan rezervasyon sayfasına yaz."],
    code: opts.code,
    notes: [
      `Kod ${opts.validMinutes} dakika geçerli.`,
      "Bu kodu kimseyle paylaşma. AhoyBoat ekibi senden kodunu istemez.",
      "Bu isteği sen yapmadıysan e-postayı yok say; kod girilmeden talep gönderilmez.",
    ],
    footer: "Bu e-postayı, bu adresle AhoyBoat'ta rezervasyon talebi gönderilmek istendiği için aldın.",
  });
}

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
    ...bookingCard(b, { priceLabel: "Toplam", price: b.estimatedPrice }),
    quote: b.message ? { label: "Kaptana notun", text: b.message } : undefined,
    steps: {
      title: "Sırada ne var?",
      items: [
        { icon: "time", text: `Genellikle en geç ${USUAL_ANSWER_HOURS} saat içinde dönüş alırsın. Talebin ${b.respondBy ? `${deadline(b.respondBy)} saatine kadar` : `${BOOKING_ANSWER_HOURS} saat`} açık kalır; o zamana kadar yanıt gelmezse kapanır, sana haber veririz.` },
        { icon: "chat", text: "Kaptanın bir sorusu olursa Mesajlarım bölümünden sana yazar; yanıtını oradan verebilirsin." },
        { icon: "pay", text: "Kaptan farklı bir fiyat yazarsa önce sana sorarız. Ödeme, rezervasyon kesinleştikten sonra yapılır." },
      ],
    },
    button: { label: "Talebimi takip et", url: b.trackingUrl },
    notes: [LINK_NOTE],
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
      `${b.guestName}, ${b.boatTitle} için rezervasyon talebi gönderdi. Talebi kaptan panelinden onaylayabilir ya da reddedebilirsin. Son yanıt zamanı: ${b.respondBy ? deadline(b.respondBy) : `${BOOKING_ANSWER_HOURS} saat`}. O zamana kadar yanıt vermezsen talep kapanır, tarih yeniden açılır.`,
    ],
    ...bookingCard(b, { withGuest: true, priceLabel: "Misafirin gördüğü tutar", price: b.estimatedPrice }),
    quote: b.message ? { label: "Misafirin notu", text: b.message } : undefined,
    button: { label: "Talebi incele", url: captainUrl("/rezervasyonlar") },
    secondary: { label: "Mesajlar", url: captainUrl("/mesajlar") },
    footer: CAPTAIN_FOOTER,
  });
}

/** The captain asked another price than the estimate. */
export function guestOffer(b: BookingMailData): RenderedEmail {
  const seen = money(b.estimatedPrice, b.currency);
  const asked = money(b.totalPrice, b.currency);
  return renderEmail({
    subject: `Kaptan fiyatını yazdı: ${b.boatTitle}`,
    preheader: `${bookingWhenShort(b)} için ${asked}. Onayını bekliyoruz.`,
    art: "wave",
    heading: "Kaptanın fiyatı onayını bekliyor",
    greeting: hello(b.guestName),
    paragraphs: [
      seen
        ? `${b.boatTitle} senin için uygun. Talebi gönderirken gördüğün toplam ${seen} idi; kaptan ${asked} yazdı.`
        : `${b.boatTitle} senin için uygun. Kaptan bu tur için ${asked} yazdı.`,
      `Sen onaylamadan rezervasyon kesinleşmez.${b.respondBy ? ` Kararını en geç ${deadline(b.respondBy)} saatine kadar verebilirsin.` : ""}`,
    ],
    ...bookingCard(b, { priceLabel: "Kaptanın fiyatı" }),
    button: { label: "Fiyatı incele ve yanıtla", url: b.trackingUrl },
    secondary: { label: "Kaptana yaz", url: webUrl("/mesajlarim") },
    notes: [LINK_NOTE],
    footer: GUEST_FOOTER,
  });
}

/** The booking stands. `by`: who said the last yes. */
export function guestApproved(b: BookingMailData, by: "CAPTAIN" | "GUEST" = "CAPTAIN"): RenderedEmail {
  return renderEmail({
    subject: `Rezervasyonun onaylandı: ${b.boatTitle}`,
    preheader: `${bookingWhenShort(b)} için yerin ayrıldı.`,
    art: "happy",
    heading: "Rezervasyonun onaylandı",
    greeting: hello(b.guestName),
    paragraphs: [
      by === "CAPTAIN"
        ? `Kaptan, ${b.boatTitle} için gönderdiğin rezervasyon talebini onayladı.`
        : `Fiyatı onayladın, ${b.boatTitle} için rezervasyonun kesinleşti.`,
      "Buluşma yeri, saat ve yanına alacakların biniş kartında.",
    ],
    ...bookingCard(b, { priceLabel: "Toplam tutar" }),
    contact: captainCard(b),
    steps: {
      title: "Sırada ne var?",
      items: [
        { icon: "pay", text: "Kaptan, ödeme ve buluşma ayrıntıları için seninle iletişime geçer." },
        { icon: "chat", text: "Sorularını Mesajlarım bölümünden kaptana yazabilirsin." },
        { icon: "edit", text: "Planın değişirse rezervasyonunu tur başlamadan önce kendi sayfasından iptal edebilirsin." },
      ],
    },
    button: { label: "Biniş kartını aç", url: b.trackingUrl },
    secondary: { label: "Kaptana yaz", url: webUrl("/mesajlarim") },
    link: b.calendarUrl ? { text: "Takviminde görmüyorsan:", label: "Google Takvim'e ekle", url: b.calendarUrl } : undefined,
    notes: [LINK_NOTE],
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
  const guest = b.closedBy === "GUEST";
  return renderEmail({
    subject: `Rezervasyon iptal edildi: ${b.boatTitle} (${bookingWhenShort(b)})`,
    side: "Kaptan",
    heading: "Bir rezervasyon iptal edildi",
    greeting: hello(b.captainName, "kaptan"),
    paragraphs: [
      guest
        ? `${b.guestName} rezervasyonunu iptal etti. Bu zaman yeniden rezervasyona açıldı.`
        : `${b.guestName} adına yapılan rezervasyon AhoyBoat tarafından iptal edildi.`,
    ],
    ...shortCard(b),
    button: { label: "Rezervasyonlarım", url: captainUrl("/rezervasyonlar") },
    footer: CAPTAIN_FOOTER,
  });
}

/** The captain said yes and the booking stands: the captain's own copy, with how to reach the guest. */
export function captainApproved(b: BookingMailData): RenderedEmail {
  return renderEmail({
    subject: `Rezervasyon kesinleşti: ${b.boatTitle} (${bookingWhenShort(b)})`,
    side: "Kaptan",
    art: "happy",
    heading: "Rezervasyon kesinleşti",
    greeting: hello(b.captainName, "kaptan"),
    paragraphs: [
      `${b.guestName} için ${b.boatTitle} rezervasyonunu onayladın.`,
      "Ödeme ve buluşma ayrıntıları için misafirine aşağıdaki bilgilerden ulaşabilirsin.",
    ],
    ...bookingCard(b, { withGuest: true, priceLabel: "Toplam tutar" }),
    contact: guestCard(b),
    button: { label: "Rezervasyonu gör", url: captainUrl("/rezervasyonlar") },
    footer: CAPTAIN_FOOTER,
  });
}

/** The guest accepted the captain's price. */
export function captainOfferAccepted(b: BookingMailData): RenderedEmail {
  return renderEmail({
    subject: `Fiyatın onaylandı: ${b.boatTitle} (${bookingWhenShort(b)})`,
    side: "Kaptan",
    art: "happy",
    heading: "Misafir fiyatını onayladı",
    greeting: hello(b.captainName, "kaptan"),
    paragraphs: [
      `${b.guestName} yazdığın fiyatı onayladı; rezervasyon kesinleşti.`,
      "Ödeme ve buluşma ayrıntıları için misafirine aşağıdaki bilgilerden ulaşabilirsin.",
    ],
    ...bookingCard(b, { withGuest: true, priceLabel: "Toplam tutar" }),
    contact: guestCard(b),
    button: { label: "Rezervasyonu gör", url: captainUrl("/rezervasyonlar") },
    footer: CAPTAIN_FOOTER,
  });
}

/** The guest gave up a request or said no to the captain's price: nothing was booked yet. */
export function captainRequestWithdrawn(b: BookingMailData, declined: boolean): RenderedEmail {
  return renderEmail({
    subject: `${declined ? "Fiyat kabul edilmedi" : "Talep geri çekildi"}: ${b.boatTitle} (${bookingWhenShort(b)})`,
    side: "Kaptan",
    heading: declined ? "Misafir fiyatı kabul etmedi" : "Misafir talebini geri çekti",
    greeting: hello(b.captainName, "kaptan"),
    paragraphs: [
      declined
        ? `${b.guestName} yazdığın fiyatı kabul etmedi. Bu zaman yeniden rezervasyona açıldı.`
        : `${b.guestName} rezervasyon talebini geri çekti. Yanıtlaman gerekmiyor.`,
    ],
    ...shortCard(b),
    button: { label: "Rezervasyonlarım", url: captainUrl("/rezervasyonlar") },
    footer: CAPTAIN_FOOTER,
  });
}

/** Receipt for a cancellation the guest made. */
export function guestCancelledOwn(b: BookingMailData, paid: boolean): RenderedEmail {
  return renderEmail({
    subject: `İptalin alındı: ${b.boatTitle}`,
    preheader: `${bookingWhenShort(b)} tarihli rezervasyonunu iptal ettin.`,
    heading: "Rezervasyonunu iptal ettin",
    greeting: hello(b.guestName),
    paragraphs: [
      `${b.boatTitle} için ${bookingWhenShort(b)} tarihli rezervasyonun isteğin üzerine iptal edildi; kaptana da haber verdik.`,
      paid
        ? "Ödemen bizde görünüyor. Ekibimiz ilanın iptal koşuluna göre iaden için sana yazacak."
        : "Bu rezervasyon için ödeme alınmadı.",
    ],
    ...shortCard(b),
    button: { label: "Diğer teknelere bak", url: webUrl("/tekne-kiralama") },
    footer: GUEST_FOOTER,
  });
}

/** To the team: money was collected and the guest cancelled. */
export function refundNeededForTeam(b: BookingMailData): RenderedEmail {
  return renderEmail({
    subject: `İade gerekiyor: ${b.boatTitle} [${reference(b.id)}]`,
    side: "Ekip",
    heading: "Ödemesi alınmış bir rezervasyon iptal edildi",
    paragraphs: ["Misafir rezervasyonunu iptal etti. İlanın iptal koşuluna bakıp iadeyi yap, sonra admin panelinde iade kaydını aç."],
    ...bookingCard(b, { withGuest: true, priceLabel: "Toplam tutar" }),
    button: { label: "Rezervasyonu aç", url: adminUrl(`/reservations/${encodeURIComponent(b.id)}`) },
    footer: "Bu e-postayı AhoyBoat ekibinde iadelerle ilgilendiğin için aldın.",
  });
}

/** Nobody answered in time. `closedBy` is the side that did not. */
export function guestExpired(b: BookingMailData): RenderedEmail {
  const own = b.closedBy === "GUEST";
  return renderEmail({
    subject: `${own ? "Teklifin süresi doldu" : "Talebin yanıtlanmadı"}: ${b.boatTitle}`,
    preheader: "Ödeme alınmadı. Başka bir tekneyle devam edebilirsin.",
    art: "sad",
    heading: own ? "Kaptanın fiyatı için süre doldu" : "Kaptan zamanında yanıt vermedi",
    greeting: hello(b.guestName),
    paragraphs: [
      own
        ? `${b.boatTitle} için kaptanın yazdığı fiyata süresi içinde yanıt gelmediği için talebin kapandı.`
        : `Üzgünüz, ${b.boatTitle} için gönderdiğin talebe kaptandan süresi içinde yanıt gelmedi ve talebin kapandı.`,
      "Bu talep için ödeme alınmadı. Aynı tarih için yeniden talep gönderebilir ya da başka bir tekne seçebilirsin.",
    ],
    ...shortCard(b),
    button: { label: "Diğer teknelere bak", url: webUrl("/tekne-kiralama") },
    footer: GUEST_FOOTER,
  });
}

export function captainExpired(b: BookingMailData): RenderedEmail {
  const own = b.closedBy === "CAPTAIN";
  return renderEmail({
    subject: `${own ? "Yanıtlanmayan talep kapandı" : "Misafir yanıt vermedi"}: ${b.boatTitle} (${bookingWhenShort(b)})`,
    side: "Kaptan",
    heading: own ? "Bir talebin süresi doldu" : "Misafir fiyatına yanıt vermedi",
    greeting: hello(b.captainName, "kaptan"),
    paragraphs: [
      own
        ? `${b.guestName} adlı misafirin talebini süresi içinde yanıtlamadığın için talep kapandı ve bu zaman yeniden rezervasyona açıldı.`
        : `${b.guestName} yazdığın fiyata süresi içinde yanıt vermedi. Talep kapandı ve bu zaman yeniden rezervasyona açıldı.`,
    ],
    ...shortCard(b),
    button: { label: "Rezervasyonlarım", url: captainUrl("/rezervasyonlar") },
    footer: CAPTAIN_FOOTER,
  });
}

export function guestReviewWanted(b: BookingMailData): RenderedEmail {
  return renderEmail({
    subject: `Turun nasıldı? ${b.boatTitle}`,
    preheader: "Tekneyi ve kaptanı puanla; bir dakikanı alır.",
    art: "happy",
    heading: "Turun nasıl geçti?",
    greeting: hello(b.guestName),
    paragraphs: [
      `${b.boatTitle} ile turun tamamlandı. Tekneyi ve kaptanı puanlamak ister misin?`,
      "Kaptan yazdığını ancak kendi değerlendirmesini yaptıktan ya da 30 gün geçtikten sonra görür.",
    ],
    ...shortCard(b),
    button: { label: "Turu değerlendir", url: b.trackingUrl },
    footer: GUEST_FOOTER,
  });
}

export function captainReviewWanted(b: BookingMailData): RenderedEmail {
  return renderEmail({
    subject: `Misafirini değerlendir: ${b.boatTitle} (${bookingWhenShort(b)})`,
    side: "Kaptan",
    heading: "Tur tamamlandı",
    greeting: hello(b.captainName, "kaptan"),
    paragraphs: [
      `${b.guestName} ile turun tamamlandı. Misafirini puanlamak ister misin?`,
      "Misafir yazdığını ancak kendi değerlendirmesini yaptıktan ya da 30 gün geçtikten sonra görür.",
    ],
    ...shortCard(b),
    button: { label: "Misafiri değerlendir", url: captainUrl("/rezervasyonlar") },
    footer: CAPTAIN_FOOTER,
  });
}
