import type {
  BookingDTO,
  BookingTrackingDTO,
  BookingEmailCodeDTO,
  BookingEmailProofDTO,
  SendBookingInput,
  ExperienceDTO,
  ConversationReportReason,
  GuestConversationDTO,
  GuestInboxPulse,
  GuestMessageDTO,
  ListingTranslations,
  PublicBoatOwnerDTO,
  PublicExperienceListItemDTO,
  PublicReviewDTO,
  RatingBreakdown,
  ReviewScores,
  RentalSearch,
  SerializedBoatDTO,
  TourPlacesDTO,
  TranslatedListing,
} from "@ahoy/shared";
import type { PublicDestination } from "@ahoy/ui/our-places";
import type { Locale } from "@/i18n/config";
import { supabase } from "@/lib/supabase";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "https://appcaptain-api.vercel.app/api/v1";

export interface PublicBoatSummary extends TranslatedListing {
  id: string;
  /** İlan no: "48213". */
  listingNo?: number | null;
  title: string | null;
  description: string | null;
  coverPhotoUrl: string | null;
  city: string | null;
  country: string | null;
  marina: string | null;
  /** One of Türkiye's 81 provinces (older API versions do not send it). */
  province?: string | null;
  /** Boats of one captain share this number within one answer; it says nothing about who. */
  captainGroup?: number;
  boatType: { key: string; label: string } | null;
  listingModels: { key: string; label: string }[];
  pricing: { listingModelKey: string; price: number; currency: string }[];
  capacity: number | null;
  length: number | null;
  cabinCount: number | null;
  productionYear: number | null;
  amenities: { key: string; label: string }[];
  rating: number | null;
  reviewCount?: number;
  /** "Misafirlerin favorisi": yeterince yorum ve çok yüksek ortalama (packages/shared/src/guest-reviews.ts). */
  guestFavorite?: boolean;
  // Liste kartı için ek alanlar (API'nin eski sürümleri döndürmeyebilir).
  photoUrls?: string[];
  instantBooking?: boolean;
  brand?: string | null;
  model?: string | null;
  enginePowerHp?: number | null;
  berths?: number | null;
  crewCount?: number | null;
  cancellationPolicy?: 'flexible' | 'moderate' | 'strict' | null;
  /** Turdan kaç gün öncesine kadar ücretsiz iptal. */
  freeCancellationDays?: number | null;
  /** Evcil hayvan: free = ücretsiz, paid = ek ücretle, no = kabul edilmiyor; null = kaptan seçmemiş. */
  petPolicy?: 'free' | 'paid' | 'no' | null;
  /** Departure point the captain confirmed on the map (null: no pin yet). */
  location?: { lat: number; lng: number } | null;
  /** Distance from a searched point (distance search only). */
  distanceKm?: number | null;
  /** Ahoy Boat'ın eklediği örnek ilan: etiketli gösterilir, rezervasyon almaz. */
  isSample?: boolean;
}

export interface PublicBoatListParams {
  city?: string;
  boatType?: string;
  listingModel?: string;
  limit?: number;
  offset?: number;
  /** Map area "west,south,east,north" (PostGIS search on the API). */
  bbox?: string;
  /** Titles and descriptions in this language where a translation is ready. */
  locale?: Locale;
}

export interface PublicExperienceListParams {
  category?: string;
  limit?: number;
  offset?: number;
  locale?: Locale;
}

interface Paginated<T> {
  items: T[];
  total: number;
}

function toQueryString(params?: Record<string, string | number | undefined>): string {
  if (!params) return "";
  const entries = Object.entries(params).filter(
    (entry): entry is [string, string | number] => entry[1] !== undefined
  );
  if (entries.length === 0) return "";
  const qs = new URLSearchParams(entries.map(([key, value]) => [key, String(value)])).toString();
  return `?${qs}`;
}

/** Turkish is the API's own language: its requests carry no parameter. */
const language = (locale: Locale | undefined) => (locale === "tr" ? undefined : locale);

/**
 * GET a public endpoint without ever throwing — a stale/unreachable API
 * deploy shouldn't crash a whole page. Logs server-side so failures are
 * still visible, but callers always get a safe fallback value.
 */
async function safeGet<T>(path: string, revalidate: number, fallback: T): Promise<T> {
  try {
    const res = await fetch(`${BASE}${path}`, { next: { revalidate } });
    if (!res.ok) {
      console.error(`GET ${path} failed: ${res.status} ${res.statusText}`);
      return fallback;
    }
    return await res.json();
  } catch (err) {
    console.error(`GET ${path} threw:`, err);
    return fallback;
  }
}

/**
 * Ahoy Asistan açık mı (API'de ANTHROPIC_API_KEY tanımlı mı)? Sunucuda, beş dakika
 * önbellekle sorulur; ana sayfadaki asistan kapalıyken hiç çizilmez. Hata = kapalı.
 */
export async function fetchChatEnabled(): Promise<boolean> {
  const data = await safeGet<{ enabled?: unknown }>("/public/chat/status", 300, { enabled: false });
  return data.enabled === true;
}

export async function fetchBoats(
  params?: PublicBoatListParams
): Promise<Paginated<PublicBoatSummary>> {
  const qs = toQueryString({ ...params, locale: language(params?.locale) });
  return safeGet(`/public/boats${qs}`, 60, { items: [], total: 0 });
}

/** The whole list or every boat in an area; the API allows up to 300 at once. */
export const MAP_RESULT_LIMIT = 300;

/**
 * Boats in a map area, from the browser ("Bu alanda ara", a picked place).
 * Throws on failure so the page can say so instead of showing an empty map.
 */
export async function fetchBoatsInArea(bbox: string, locale: Locale, signal?: AbortSignal): Promise<Paginated<PublicBoatSummary>> {
  const res = await fetch(`${BASE}/public/boats${toQueryString({ bbox, limit: MAP_RESULT_LIMIT, locale: language(locale) })}`, {
    signal,
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Boat search failed (${res.status})`);
  return res.json();
}

/** Published places for the place search, from the browser (one request per page load). */
let places: Promise<PublicDestination[]> | null = null;
export function fetchPlaces(): Promise<PublicDestination[]> {
  places ??= fetch(`${BASE}/public/destinations`)
    .then(async (res) => {
      if (!res.ok) throw new Error(`Places failed (${res.status})`);
      return ((await res.json()) as { items: PublicDestination[] }).items;
    })
    .catch((err) => {
      places = null;
      throw err;
    });
  return places;
}

/** Address of the listing counters (lib/listingStats). */
export const LISTING_EVENTS_URL = `${BASE}/public/listing-events`;

/** Boats around a point, nearest first, from the browser. */
export async function fetchBoatsNear(at: { lat: number; lng: number }, radiusKm: number, locale: Locale, signal?: AbortSignal): Promise<PublicBoatSummary[]> {
  const res = await fetch(`${BASE}/public/boats${toQueryString({ near: `${at.lat},${at.lng}`, radiusKm, limit: 40, locale: language(locale) })}`, { signal, cache: "no-store" });
  if (!res.ok) throw new Error(`Nearby boats failed (${res.status})`);
  return ((await res.json()) as Paginated<PublicBoatSummary>).items;
}

/** Boats that cannot be booked as searched → the closest time each is free (null: none nearby). Throws on failure. */
export async function fetchTakenBoats(search: RentalSearch, signal?: AbortSignal): Promise<Map<string, RentalSearch | null>> {
  const { start, end, from, to } = search;
  const res = await fetch(`${BASE}/public/boats/availability${toQueryString({ start, end, from: from ?? undefined, to: to ?? undefined })}`, { signal, cache: "no-store" });
  if (!res.ok) throw new Error(`Availability failed (${res.status})`);
  const { taken } = (await res.json()) as { taken: { id: string; alternatives: RentalSearch[] }[] };
  return new Map(taken.map((b) => [b.id, b.alternatives[0] ?? null]));
}

/** Lists a visitor can join from the website (API: POST /public/subscribe). */
export type SubscribeSource = "app" | "newsletter";

/**
 * Leaves an e-mail on a list: "app" (uygulama çıkınca haber ver) or "newsletter"
 * (Deniz Bülteni). Resolves on success; throws with a Turkish message otherwise.
 */
export async function subscribeEmail(email: string, source: SubscribeSource, turnstileToken?: string | null): Promise<void> {
  const res = await fetch(`${BASE}/public/subscribe`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, source, ...(turnstileToken ? { turnstileToken } : {}) }),
  });
  if (res.ok) return;
  let message = "Kayıt alınamadı. Lütfen biraz sonra tekrar dene.";
  try {
    const data = (await res.json()) as { message?: string };
    if (res.status === 429 || res.status === 400) message = data.message ?? message;
  } catch {
    // body yoksa genel mesaj kalır
  }
  throw new Error(message);
}

/** Bülten e-postasındaki ayrılma kodu. false: kod bizim değil (bozuk bağlantı). */
export async function leaveNewsletter(code: string): Promise<boolean> {
  const res = await fetch(`${BASE}/public/unsubscribe`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code }),
  });
  if (res.ok) return true;
  if (res.status === 404 || res.status === 400) return false;
  throw new Error("unsubscribe failed");
}

/** A published destination page a listing belongs to (its departure point is in the area), most specific first. */
export interface BoatDestinationRef {
  slug: string;
  kind: string;
  name: string;
  parent: { slug: string; name: string } | null;
}

/** The public listing: the boat plus what only the public endpoint adds. */
export type PublicBoatDetail = SerializedBoatDTO & TranslatedListing & {
  /** The captain's own title, whatever language the listing came in. */
  originalTitle?: string | null;
  /** Languages the listing is ready in, with its title there. */
  translations?: ListingTranslations;
  /** The captain's own menus, packages and extras: Turkish text → text in this language. */
  offerTexts?: Record<string, string>;
  isSample?: boolean;
  /** Guests' ratings and newest reviews; null/empty until the first one. */
  rating?: number | null;
  reviewCount?: number;
  guestFavorite?: boolean;
  /** Star counts and averages per aspect; missing from older API versions. */
  breakdown?: RatingBreakdown;
  reviews?: PublicReviewDTO[];
  /** Older API versions do not send it. */
  destinations?: BoatDestinationRef[];
  /** Places near the departure point; null or missing when there is nothing to say. */
  tourPlaces?: TourPlacesDTO | null;
};

export async function fetchBoat(id: string, locale: Locale): Promise<PublicBoatDetail | null> {
  return safeGet(`/public/boats/${encodeURIComponent(id)}${toQueryString({ locale: language(locale) })}`, 60, null);
}

/**
 * The listing behind its 8-character reference (the end of its address). While an older
 * API without the lookup is live, the newest listings are searched instead.
 */
export async function fetchBoatByRef(ref: string, locale: Locale): Promise<PublicBoatDetail | null> {
  if (!/^[a-z0-9]{8}$/.test(ref)) return null;
  const boat = await safeGet<PublicBoatDetail | null>(`/public/boats/ref/${ref}${toQueryString({ locale: language(locale) })}`, 60, null);
  if (boat) return boat;
  const list = await safeGet<Paginated<PublicBoatSummary>>("/public/boats?limit=100", 60, { items: [], total: 0 });
  const hit = list.items.find((b) => b.id.toLowerCase().endsWith(ref));
  return hit ? fetchBoat(hit.id, locale) : null;
}

export async function fetchExperiences(
  params?: PublicExperienceListParams
): Promise<Paginated<PublicExperienceListItemDTO>> {
  const qs = toQueryString({ ...params, locale: language(params?.locale) });
  return safeGet(`/public/experiences${qs}`, 60, { items: [], total: 0 });
}

export type PublicExperienceDetail = ExperienceDTO & TranslatedListing & { translations?: ListingTranslations; owner?: PublicBoatOwnerDTO | null };

export async function fetchExperience(id: string, locale: Locale): Promise<PublicExperienceDetail | null> {
  return safeGet(`/public/experiences/${id}${toQueryString({ locale: language(locale) })}`, 60, null);
}

export interface PublicLocation {
  city: string;
  boatCount: number;
}

export async function fetchLocations(): Promise<PublicLocation[]> {
  return safeGet("/public/locations", 60, []);
}

// --- Booking ---

export interface BlockedRange {
  startDate: string;
  endDate: string;
  /** Saatlik tur ya da kapatılan saatler; yoksa gün(ler) bütünüyle dolu. */
  startTime?: string | null;
  endTime?: string | null;
}

export async function fetchAvailability(boatId: string): Promise<BlockedRange[]> {
  const data = await safeGet<{ blockedRanges?: BlockedRange[] }>(
    `/bookings/boat/${boatId}/availability`,
    0,
    {}
  );
  return data.blockedRanges ?? [];
}

/** `turnstileToken`: components/sh/Turnstile anahtarı (API'de TURNSTILE_SECRET_KEY varsa zorunlu). */
/** API'nin geri çevirdiği istek: açıklaması Türkçedir, öteki dilde `code` ile dil dosyasındaki karşılığı bulunur. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code: string | null) {
    super(message);
  }
}

async function postBooking<T>(path: string, body: object, headers: Record<string, string> = {}): Promise<T> {
  const res = await fetch(`${BASE}/bookings${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { message?: string; code?: string };
    throw new ApiError(err.message ?? "", res.status, err.code ?? null);
  }
  return res.json();
}

/** Hesabı olmayan misafirin adresine 6 haneli kod gönderir; dönen metin kodla birlikte geri verilir. */
export async function sendBookingEmailCode(email: string, turnstileToken?: string | null): Promise<string> {
  const data = await postBooking<BookingEmailCodeDTO>("/email-code", turnstileToken ? { email, turnstileToken } : { email });
  return data.ticket;
}

/** Doğru kod, talebe eklenecek kanıta dönüşür. */
export async function verifyBookingEmail(ticket: string, code: string): Promise<string> {
  return (await postBooking<BookingEmailProofDTO>("/email-code/verify", { ticket, code })).proof;
}

export async function submitBooking(
  input: SendBookingInput,
  turnstileToken?: string | null
): Promise<{ trackingPath: string }> {
  // Giriş yapmış müşteriden kod istenmez: API adresi oturumdan tanır.
  const { data } = await supabase.auth.getSession();
  const { booking } = await postBooking<{ booking: { trackingPath: string } }>(
    "",
    turnstileToken ? { ...input, turnstileToken } : input,
    data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {}
  );
  return { trackingPath: booking.trackingPath };
}

/** E-postadaki bağlantıyla açılan tek rezervasyon; giriş gerekmez. `step` verilmezse yalnız okunur. */
export async function trackBooking(
  code: string,
  step?: "accept" | "cancel" | "review",
  body?: { rating: number; comment: string | null; scores?: ReviewScores }
): Promise<BookingTrackingDTO> {
  const res = await fetch(`${BASE}/bookings/track/${encodeURIComponent(code)}${step ? `/${step}` : ""}`, {
    method: step ? "POST" : "GET",
    cache: "no-store",
    ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  });
  const data = (await res.json().catch(() => ({}))) as { booking?: BookingTrackingDTO; message?: string; code?: string };
  if (!res.ok || !data.booking) throw new ApiError(data.message ?? "", res.status, data.code ?? null);
  return data.booking;
}

/**
 * Logged-in customer's own bookings. Never throws — an expired session or an
 * unreachable API should just show an empty list, not crash the page.
 */
export async function fetchMyBookings(): Promise<BookingDTO[]> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return [];

  try {
    const res = await fetch(`${BASE}/bookings/mine`, {
      headers: { Authorization: `Bearer ${session.access_token}` },
      cache: "no-store",
    });
    if (!res.ok) {
      console.error(`GET /bookings/mine failed: ${res.status} ${res.statusText}`);
      return [];
    }
    const data = await res.json();
    return (data.items as BookingDTO[]) ?? [];
  } catch (err) {
    console.error("GET /bookings/mine threw:", err);
    return [];
  }
}

/* ==========================================================================
   Müşteri mesajlaşması — Supabase oturumuyla (Authorization: Bearer)
   ========================================================================== */

/** Oturum yoksa "AUTH" hatası fırlatır; çağıran giriş penceresini açar. */
async function customerFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new Error("AUTH");
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      Authorization: `Bearer ${session.access_token}`,
    },
  });
  if (res.status === 401) throw new Error("AUTH");
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { message?: string; code?: string };
    // Kod, öteki dilde doğru metni seçmek için taşınır (CONTACT_BLOCKED, PAYMENT_BLOCKED).
    throw Object.assign(new Error(err.message ?? "İstek başarısız oldu"), { code: err.code });
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

/** İlan sayfasından kaptana mesaj — aynı tekne için açık konuşma varsa ona eklenir. */
export async function sendBoatMessage(
  boatId: string,
  content: string,
  turnstileToken?: string | null
): Promise<{ conversationId: string }> {
  return customerFetch(`/customer/boats/${boatId}/messages`, {
    method: "POST",
    body: JSON.stringify(turnstileToken ? { content, turnstileToken } : { content }),
  });
}

export async function fetchMyConversations(): Promise<GuestConversationDTO[]> {
  const data = await customerFetch<{ conversations: GuestConversationDTO[] }>("/customer/conversations");
  return data.conversations;
}

/** "Anything new?" for the open inbox: asked every few seconds, the lists are loaded only when it changed. */
export async function fetchInboxPulse(): Promise<GuestInboxPulse> {
  return customerFetch("/customer/conversations/pulse");
}

export async function fetchConversation(id: string): Promise<{ conversation: GuestConversationDTO; messages: GuestMessageDTO[] }> {
  return customerFetch(`/customer/conversations/${id}`);
}

export async function sendConversationMessage(id: string, content: string): Promise<GuestMessageDTO> {
  const data = await customerFetch<{ message: GuestMessageDTO }>(`/customer/conversations/${id}/messages`, {
    method: "POST",
    body: JSON.stringify({ content }),
  });
  return data.message;
}

/** Sohbeti ekibimize bildirir; son mesajlar şikayetle birlikte gider. */
export function reportConversation(id: string, reason: ConversationReportReason): Promise<void> {
  return customerFetch(`/customer/conversations/${id}/report`, { method: "POST", body: JSON.stringify({ reason }) });
}

/** Kaptanı engeller: iki taraf da birbirine yazamaz. */
export function blockConversation(id: string): Promise<void> {
  return customerFetch(`/customer/conversations/${id}/block`, { method: "POST" });
}

export function unblockConversation(id: string): Promise<void> {
  return customerFetch(`/customer/conversations/${id}/block`, { method: "DELETE" });
}

/** A gift card request from /hediye-karti (API: POST /public/gift-card-requests). No money is taken online. */
export interface GiftCardRequest {
  amount: number;
  /** Kart görünümü (components/gift/giftDesigns.tsx kimliği). */
  design?: string;
  recipientName: string;
  recipientEmail?: string;
  message?: string;
  senderName: string;
  senderEmail: string;
  senderPhone?: string;
}

/**
 * Sends a gift card request to the Ahoy team. Resolves with the request reference
 * ("#AB12CD34"); throws with a Turkish message otherwise.
 */
export async function requestGiftCard(input: GiftCardRequest, turnstileToken?: string | null): Promise<string> {
  const res = await fetch(`${BASE}/public/gift-card-requests`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...input, ...(turnstileToken ? { turnstileToken } : {}) }),
  });
  let data: { reference?: string; message?: string; fields?: { message?: string }[] } = {};
  try {
    data = await res.json();
  } catch {
    // body yoksa genel mesaj kalır
  }
  if (res.ok) return data.reference ?? "";
  const fallback = "Talebin gönderilemedi. Lütfen biraz sonra tekrar dene.";
  if (res.status === 400) throw new Error(data.fields?.[0]?.message ?? data.message ?? fallback);
  if (res.status === 429) throw new Error(data.message ?? fallback);
  throw new Error(fallback);
}

/** Tanıtım ortağı kaydı (API: POST /public/affiliate-requests, Turnstile "affiliate"). */
export interface AffiliateRequest {
  name: string;
  email: string;
  channel: string;
  link: string;
  note: string;
}

/** Kaydı gönderir; kayıt numarasını ("#AB12CD34") döndürür, aksi halde Türkçe mesajla hata fırlatır. */
export async function requestAffiliate(input: AffiliateRequest, turnstileToken?: string | null): Promise<string> {
  const res = await fetch(`${BASE}/public/affiliate-requests`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...input, ...(turnstileToken ? { turnstileToken } : {}) }),
  });
  let data: { reference?: string; message?: string; fields?: { message?: string }[] } = {};
  try {
    data = await res.json();
  } catch {
    // body yoksa genel mesaj kalır
  }
  if (res.ok) return data.reference ?? "";
  const fallback = "Kaydın gönderilemedi. Lütfen biraz sonra tekrar dene.";
  if (res.status === 400) throw new Error(data.fields?.[0]?.message ?? data.message ?? fallback);
  if (res.status === 429) throw new Error(data.message ?? fallback);
  throw new Error(fallback);
}

/** İletişim formu (API: POST /admin/support/tickets — herkese açık, Turnstile "support"). */
export interface SupportMessage {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}

/** Destek talebi açar; talep numarasını ("#AB12CD34") döndürür, aksi halde Türkçe mesajla hata fırlatır. */
export async function sendSupportMessage(input: SupportMessage, turnstileToken?: string | null): Promise<string> {
  const res = await fetch(`${BASE}/admin/support/tickets`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      subject: input.subject,
      body: input.message,
      guestName: input.name,
      guestEmail: input.email,
      ...(input.phone ? { guestPhone: input.phone } : {}),
      ...(turnstileToken ? { turnstileToken } : {}),
    }),
  });
  let data: { ticket?: { id?: string }; message?: string } = {};
  try {
    data = await res.json();
  } catch {
    // body yoksa genel mesaj kalır
  }
  if (res.ok) return data.ticket?.id ? `#${data.ticket.id.slice(-8).toUpperCase()}` : "";
  const fallback = "Mesajın gönderilemedi. Lütfen biraz sonra tekrar dene ya da bizi ara.";
  if (res.status === 429) throw new Error(data.message ?? fallback);
  throw new Error(fallback);
}
