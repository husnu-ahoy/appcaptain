/**
 * Panelin eski İngilizce adresleri. Gönderilmiş e-postalarda, yer imlerinde ve Supabase'in
 * Google dönüş izinlerinde (/login) durdukları için yeni adrese yönlenirler; sorgu ve #token
 * yönlendirmede korunur. Sıra önemli: özel adres genelinden önce gelir.
 */
const OLD_PATHS = [
  ["/boats/new", "/teknelerim/yeni"],
  ["/boats/:id/calendar", "/takvim?tekne=:id"],
  ["/boats/:id/edit", "/teknelerim/:id"],
  ["/boats/:id/preview", "/teknelerim/:id/onizleme"],
  ["/boats/:id", "/teknelerim/:id"],
  ["/boats", "/teknelerim"],
  ["/bookings", "/rezervasyonlar"],
  ["/calendar", "/takvim"],
  ["/discounts", "/indirimler"],
  ["/experiences/:id", "/deneyimlerim/:id"],
  ["/experiences", "/deneyimlerim"],
  ["/messages/:id", "/mesajlar/:id"],
  ["/messages", "/mesajlar"],
  ["/payments", "/odemeler"],
  ["/profile/setup", "/profil/bilgiler"],
  ["/profile/password", "/profil/sifre"],
  ["/profile", "/profil"],
  ["/login", "/giris"],
  ["/signup", "/kayit"],
  ["/forgot-password", "/sifremi-unuttum"],
  ["/reset-password", "/sifre-yenile"],
  ["/activate", "/aktivasyon"],
  ["/legal/terms", "/yasal/kullanim-kosullari"],
  ["/legal/privacy", "/yasal/gizlilik"],
  ["/legal/kvkk", "/yasal/kvkk"],
  ["/legal/cookies", "/yasal/cerezler"],
  ["/legal", "/yasal"],
];

export const oldPathRedirects = OLD_PATHS.map(([source, destination]) => ({ source, destination, permanent: false }));
