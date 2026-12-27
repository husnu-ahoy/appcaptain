/** Kodların paneldeki Türkçe karşılıkları ve etiket tonları; tek yerde. */
import type { Tone } from "@ahoy/ui/panel";

type Label = { label: string; tone: Tone };
const pick = (map: Record<string, Label>) => (key: string | null | undefined): Label =>
  (key && map[key]) || { label: key || "—", tone: "neutral" };

export const BOAT_STATUS: Record<string, Label> = {
  DRAFT: { label: "Taslak", tone: "neutral" },
  PENDING_REVIEW: { label: "Onay bekliyor", tone: "warning" },
  ACTIVE: { label: "Yayında", tone: "success" },
  REJECTED: { label: "Reddedildi", tone: "danger" },
  SUSPENDED: { label: "Askıda", tone: "danger" },
};
export const boatStatus = pick(BOAT_STATUS);

export const EXPERIENCE_STATUS: Record<string, Label> = {
  DRAFT: { label: "Taslak", tone: "neutral" },
  PENDING_REVIEW: { label: "Onay bekliyor", tone: "warning" },
  CHANGES_REQUESTED: { label: "Değişiklik istendi", tone: "warning" },
  APPROVED: { label: "Onaylı", tone: "success" },
  ACTIVE: { label: "Yayında", tone: "success" },
  PAUSED: { label: "Duraklatıldı", tone: "neutral" },
  REJECTED: { label: "Reddedildi", tone: "danger" },
};
export const experienceStatus = pick(EXPERIENCE_STATUS);

export const BOOKING_STATUS: Record<string, Label> = {
  PENDING: { label: "Onay bekliyor", tone: "warning" },
  OFFERED: { label: "Misafir onayı bekleniyor", tone: "warning" },
  APPROVED: { label: "Onaylandı", tone: "success" },
  EXPIRED: { label: "Süresi doldu", tone: "neutral" },
  COMPLETED: { label: "Tamamlandı", tone: "neutral" },
  CANCELLED: { label: "İptal edildi", tone: "danger" },
  REJECTED: { label: "Reddedildi", tone: "danger" },
};
export const bookingStatus = pick(BOOKING_STATUS);

export const PAYMENT_STATUS: Record<string, Label> = {
  PENDING: { label: "Tahsil edilmedi", tone: "warning" },
  PAID: { label: "Tahsil edildi", tone: "success" },
  PAYOUT_SENT: { label: "Kaptana aktarıldı", tone: "info" },
  REFUNDED: { label: "İade edildi", tone: "neutral" },
  FAILED: { label: "Başarısız", tone: "danger" },
};
export const paymentStatus = pick(PAYMENT_STATUS);

export const DOCUMENT_STATUS: Record<string, Label> = {
  PENDING: { label: "Bekliyor", tone: "warning" },
  APPROVED: { label: "Onaylı", tone: "success" },
  REJECTED: { label: "Reddedildi", tone: "danger" },
};
export const documentStatus = pick(DOCUMENT_STATUS);

export const MARKET_LABELS: Record<string, string> = { istanbul: "İstanbul", coastal: "Ege ve Akdeniz" };

export const RENTAL_TYPE_LABELS: Record<string, string> = {
  HOURLY: "Saatlik",
  DAILY: "Günlük",
  WEEKLY: "Haftalık",
  STAY: "Konaklamalı",
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  card: "Kart",
  bank_transfer: "Havale / EFT",
  cash: "Nakit",
  unknown: "Belirtilmemiş",
};

/** Denetim kaydı eylemleri: "BOAT_STATUS_CHANGED_TO_ACTIVE" → "İlan yayına alındı". */
const ACTIONS: Record<string, string> = {
  BOAT_STATUS_CHANGED_TO_ACTIVE: "İlan yayına alındı",
  BOAT_STATUS_CHANGED_TO_REJECTED: "İlan reddedildi",
  BOAT_STATUS_CHANGED_TO_SUSPENDED: "İlan askıya alındı",
  BOAT_STATUS_CHANGED_TO_PENDING_REVIEW: "İlan incelemeye alındı",
  BOAT_STATUS_CHANGED_TO_DRAFT: "İlan taslağa alındı",
  BOAT_PUBLISHED_FOR_CAPTAIN: "Kaptan adına ilan yayınlandı",
  BOAT_SUBMITTED_FOR_CAPTAIN: "Kaptan adına ilan incelemeye gönderildi",
  BOAT_CREATED_FOR_CAPTAIN: "Kaptan adına ilan açıldı",
  BOAT_EDITED_FOR_CAPTAIN: "Kaptan adına ilan düzenlendi",
  BOAT_FIELDS_UPDATED: "İlan metni düzenlendi",
  BOAT_PHOTO_DELETED: "İlan fotoğrafı silindi",
  BOAT_PRICING_UPDATED: "İlan fiyatı değişti",
  BOAT_DAY_PRICES_SET: "Günlere özel fiyat verildi",
  BOAT_DAY_PRICES_CLEARED: "Günler standart fiyata döndü",
  BOAT_CALENDAR_CLOSED: "Takvimde gün kapatıldı",
  BOAT_CALENDAR_REOPENED: "Takvimde gün açıldı",
  BOAT_DOCUMENT_APPROVED: "Tekne belgesi onaylandı",
  BOAT_DOCUMENT_REJECTED: "Tekne belgesi reddedildi",
  BULK_BOATS_DELETED: "İlanlar silindi",
  BRAND_MODEL_REQUEST_FOR_CAPTAIN: "Kaptan adına marka talebi",
  BROADCAST_SENT: "Toplu e-posta gönderildi",
  CONVERSATION_REPORT_REVIEWED: "Sohbet şikayeti incelendi",
  CONVERSATION_REPORT_NEW: "Sohbet şikayeti yeniden açıldı",
  CAPTAIN_CREATED: "Kaptan hesabı açıldı",
  CAPTAIN_INVITE_SENT: "Kaptana giriş e-postası gönderildi",
  CAPTAIN_UPDATED: "Kaptan bilgileri değişti",
  DOCUMENT_VIEWED: "Belge görüntülendi",
  EXPERIENCE_STATUS_CHANGED_TO_APPROVED: "Deneyim onaylandı",
  EXPERIENCE_STATUS_CHANGED_TO_REJECTED: "Deneyim reddedildi",
  EXPERIENCE_STATUS_CHANGED_TO_CHANGES_REQUESTED: "Deneyim için değişiklik istendi",
  FINANCE_REPORT_EXPORTED: "Finans raporu indirildi",
  GLOBAL_COMMISSION_RATE_SET: "Genel komisyon oranı kaydedildi",
  OWNER_COMMISSION_RATE_SET: "Kaptana özel komisyon kaydedildi",
  OWNER_COMMISSION_RATE_REMOVED: "Kaptana özel komisyon kaldırıldı",
  PAYMENT_MARKED_PAID: "Ödeme tahsil edildi",
  PAYMENT_REFUNDED: "Ödeme iade edildi",
  PAYOUT_APPROVED: "Kaptana ödeme aktarıldı",
  PAYOUT_DELAYED: "Kaptan ödemesi ertelendi",
  RESERVATION_CANCELLED: "Rezervasyon iptal edildi",
  RESERVATION_REFUNDED: "Rezervasyon iade edildi",
  KYC_DOC_CREATED: "Kimlik belgesi eklendi",
  KYC_DOC_DELETED: "Kimlik belgesi silindi",
  KYC_DOC_APPROVED: "Kimlik belgesi onaylandı",
  KYC_DOC_REJECTED: "Kimlik belgesi reddedildi",
  OWNER_BADGE_SET: "Kaptana rozet verildi",
  OWNER_BADGE_REMOVED: "Kaptanın rozeti kaldırıldı",
  OWNER_WARNING_SENT: "Kaptana uyarı gönderildi",
  USER_SUSPENDED: "Kaptan askıya alındı",
  USER_UNSUSPENDED: "Kaptanın askısı kaldırıldı",
  GUEST_SUSPENDED: "Misafir askıya alındı",
  GUEST_UNSUSPENDED: "Misafirin askısı kaldırıldı",
  GUEST_BANNED: "Misafir engellendi",
  GUEST_PASSWORD_RESET_TRIGGERED: "Misafire şifre e-postası gönderildi",
  REVIEW_HIDDEN: "Yorum gizlendi",
  REVIEW_RESTORED: "Yorum yeniden gösterildi",
  REVIEW_DELETED: "Yorum silindi",
  REVIEW_OWNER_RESPONSE_APPROVED: "Kaptan yanıtı onaylandı",
  REVIEW_OWNER_RESPONSE_REMOVED: "Kaptan yanıtı kaldırıldı",
  REVIEW_REPORT_CLEARED: "Yorum şikayeti kapatıldı",
  REVIEW_USER_WARNED: "Yorum sahibine uyarı gönderildi",
  TEMPLATE_CREATED: "Yanıt şablonu eklendi",
  TEMPLATE_DELETED: "Yanıt şablonu silindi",
  TICKET_ASSIGNED: "Destek talebi atandı",
  TICKET_CREATED: "Destek talebi açıldı",
  TICKET_REPLIED: "Destek talebi yanıtlandı",
  TICKET_UPDATED: "Destek talebi güncellendi",
  ADMIN_CREATED: "Yönetici eklendi",
  ADMIN_UPDATED: "Yönetici güncellendi",
  ADMIN_DEACTIVATED: "Yönetici devre dışı bırakıldı",
  SETTING_UPDATED: "Ayar değişti",
  SETTINGS_BULK_UPDATED: "Ayarlar değişti",
  BLOG_POST_CREATED: "Blog yazısı eklendi",
  BLOG_POST_UPDATED: "Blog yazısı düzenlendi",
  BLOG_POST_PUBLISHED: "Blog yazısı yayınlandı",
  BLOG_POST_UNPUBLISHED: "Blog yazısı yayından kaldırıldı",
  BLOG_POST_DELETED: "Blog yazısı silindi",
  BLOG_POST_COVER_UPDATED: "Blog kapağı değişti",
  BLOG_POST_COVER_REMOVED: "Blog kapağı kaldırıldı",
  DESTINATION_CREATED: "Destinasyon eklendi",
  DESTINATION_UPDATED: "Destinasyon düzenlendi",
  DESTINATION_PUBLISHED: "Destinasyon yayınlandı",
  DESTINATION_UNPUBLISHED: "Destinasyon yayından kaldırıldı",
  DESTINATION_DELETED: "Destinasyon silindi",
  DESTINATION_COVER_UPDATED: "Destinasyon kapağı değişti",
  DESTINATION_COVER_REMOVED: "Destinasyon kapağı kaldırıldı",
  DESTINATIONS_REORDERED: "Destinasyon sırası değişti",
};
export const ACTION_OPTIONS = Object.entries(ACTIONS)
  .map(([value, label]) => ({ value, label }))
  .sort((a, b) => a.label.localeCompare(b.label, "tr"));
export const actionLabel = (code: string) => ACTIONS[code] ?? code;

export const dateTr = (value: string | Date | null | undefined) =>
  value ? new Date(value).toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Istanbul" }) : "—";

/** Rezervasyon günleri gece yarısı UTC olarak saklanır; o gün aynen gösterilir. */
export const bookingDay = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "—";

export const moneyTr = (amount: number, currency = "TRY") =>
  new Intl.NumberFormat("tr-TR", { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(amount);

export const TICKET_STATUS: Record<string, Label> = {
  OPEN: { label: "Yanıt bekliyor", tone: "warning" },
  IN_PROGRESS: { label: "İşlemde", tone: "info" },
  RESOLVED: { label: "Çözüldü", tone: "success" },
  CLOSED: { label: "Kapatıldı", tone: "neutral" },
};
export const ticketStatus = pick(TICKET_STATUS);
export const PRIORITY_LABELS: Record<string, string> = { LOW: "Düşük", NORMAL: "Normal", HIGH: "Yüksek", URGENT: "Acil" };

export const dateTimeTr = (value: string) =>
  new Date(value).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });
