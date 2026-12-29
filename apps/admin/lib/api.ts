import type { PickedPlace, PublicDestination } from "@ahoy/ui";
import {
  BoatBrandCategory,
  BOAT_BRAND_CATEGORY_LABELS,
  type BoatBrandDTO,
  type BoatModelDTO,
  type BrandModelRequestDTO,
  type ConversationReportReason,
  type SystemReportReason,
  type ConversationSide,
  type CreateBrandModelRequestInput,
  type CreateDiscountInput,
  type DiscountDTO,
  type DiscountListQuery,
  type DiscountListResponse,
  type ListingTranslationView,
  type TranslationLocale,
  type UpdateDiscountInput,
} from "@ahoy/shared";
import type {
  BlockResponseDTO,
  BoatMarket,
  DayPriceDTO,
  ExperienceAgeGroup,
  ExperiencePickupZone,
  MockReservationDTO,
} from "@ahoy/shared";
import type { CalendarBoat, CalendarBooking } from "@ahoy/ui/panel/calendar";
import { ApiError } from "@ahoy/boat-wizard/api";
const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const V1 = `${BASE}/api/v1`;

// One ApiError class for the admin pages and the shared boat wizard (`instanceof` checks);
// it also carries the API's error code and field-level validation errors.
export { ApiError };

export async function request<T>(
  path: string,
  options: { method?: string; body?: unknown } = {}
): Promise<T> {
  const { method = "GET", body } = options;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const res = await fetch(`${V1}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    // The admin session cookie; /public routes allow any origin but no credentials (see app.ts CORS).
    credentials: path.startsWith("/public/") ? "omit" : "include",
  });

  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // A gateway answered instead of the API (time-out, deployment): no JSON to read.
    data = null;
  }
  if (!res.ok) {
    // The session ended (it lasts an hour): sign in again and come back to this page.
    if (res.status === 401 && !path.startsWith("/admin/auth/") && typeof window !== "undefined") {
      const here = window.location.pathname + window.location.search;
      if (!here.startsWith("/login")) window.location.assign(`/login?next=${encodeURIComponent(here)}`);
    }
    throw new ApiError(res.status, (data && data.message) || `Sunucu yanıt vermedi (${res.status}). Biraz sonra tekrar dene.`, {
      code: data?.code,
      fields: Array.isArray(data?.fields) ? data.fields : undefined,
      // Blog publish answers 400 NOT_READY with a top-level `problems` list.
      details: data?.details ?? (Array.isArray(data?.problems) ? { problems: data.problems } : undefined),
    });
  }
  return data as T;
}

export type TranslatedType = "boats" | "experiences";
export type SubscriberSource = "newsletter" | "app";
export type SignupType = "owner" | "affiliate";
/** Şikayet edilen bir sohbet ve şikayet anındaki son mesajları. */
export interface ConversationReportRow {
  id: string;
  /** "SYSTEM": filed by itself after repeated tries to leave the platform. */
  reportedBy: ConversationSide | "SYSTEM";
  reason: ConversationReportReason | SystemReportReason;
  status: "NEW" | "REVIEWED";
  guestName: string;
  guestEmail: string;
  messages: { senderType: string; senderName: string; content: string; createdAt: string }[];
  reviewedAt: string | null;
  createdAt: string;
  captain: { id: string; fullName: string | null; email: string | null };
}
export interface OwnerSignup {
  type: "owner";
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  boats: number;
  suspended: boolean;
  createdAt: string;
}
export interface BoatCalendarData {
  boat: CalendarBoat & { title: string | null };
  bookings: CalendarBooking[];
  blocks: BlockResponseDTO[];
  dayPrices: DayPriceDTO[];
  mockReservations: MockReservationDTO[];
}

export interface AffiliateSignup {
  type: "affiliate";
  id: string;
  name: string;
  email: string;
  channel: string | null;
  link: string | null;
  note: string | null;
  status: string;
  createdAt: string;
}
export interface SignupFeed {
  items: { type: SignupType; id: string; name: string; createdAt: string }[];
  newOwners: number;
  newAffiliates: number;
}

export interface GuestSummary {
  /** The guest's latest booking. */
  id: string;
  name: string;
  email: string;
  phone: string | null;
  bookingCount: number;
  /** Collected money that was not refunded. */
  paid: number;
  lastBookingAt: string;
}

export const api = {
  login: (email: string, password: string) =>
    request<{
      admin: { id: string; email: string; fullName: string; role: string };
    }>("/admin/auth/login", { method: "POST", body: { email, password } }),

  logout: () =>
    request<{ ok: boolean }>("/admin/auth/logout", { method: "POST" }).catch(() => {}),

  me: () =>
    request<{ admin: { id: string; email: string; fullName: string; role: string; isActive: boolean } }>(
      "/admin/auth/me"
    ),

  // --- Boats ---
  listBoats: (
    query: {
      status?: string;
      search?: string;
      boatTypeKey?: string;
      location?: string;
      priceMin?: number;
      priceMax?: number;
      dateFrom?: string;
      dateTo?: string;
      page?: number;
      limit?: number;
    } = {}
  ) => {
    const params = new URLSearchParams();
    if (query.status) params.set("status", query.status);
    if (query.search) params.set("search", query.search);
    if (query.boatTypeKey) params.set("boatTypeKey", query.boatTypeKey);
    if (query.location) params.set("location", query.location);
    if (query.priceMin !== undefined) params.set("priceMin", String(query.priceMin));
    if (query.priceMax !== undefined) params.set("priceMax", String(query.priceMax));
    if (query.dateFrom) params.set("dateFrom", query.dateFrom);
    if (query.dateTo) params.set("dateTo", query.dateTo);
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    const qs = params.toString();
    return request<{
      items: {
        id: string;
        listingNo: number | null;
        title: string | null;
        status: string;
        approvalType: string;
        boatTypeKey: string | null;
        submittedAt: string | null;
        createdAt: string;
        updatedAt: string;
        owner: { id: string; email: string | null; fullName: string | null };
        featureValues: { featureKey: string; value: string | null }[];
        market: BoatMarket;
        boatTypeLabel: string | null;
        coverUrl: string | null;
        isReadyForReview: boolean;
      }[];
      total: number;
      page: number;
      limit: number;
      /** Listings per status, with the other filters applied. */
      counts: Record<string, number>;
    }>(`/admin/boats${qs ? `?${qs}` : ""}`);
  },
  getBoatTypes: () =>
    request<{ types: { key: string; label: string }[] }>("/admin/boats/types"),
  getBoatCities: () =>
    request<{ cities: string[] }>("/admin/boats/cities"),
  getBoat: (id: string) =>
    request<{
      boat: {
        id: string;
        listingNo: number | null;
        title: string | null;
        description: string | null;
        rulesText: string | null;
        checkInNotes: string | null;
        checkOutNotes: string | null;
        status: string;
        boatTypeKey: string | null;
        rejectionReason: string | null;
        createdAt: string;
        updatedAt: string;
        submittedAt: string | null;
        reviewedAt: string | null;
        owner: { id: string; email: string | null; fullName: string | null; phone: string | null };
        photos: { id: string; publicUrl: string | null; storagePath: string; isCover: boolean; sortOrder: number; altText: string | null }[];
        documents: {
          id: string;
          documentTypeKey: string;
          label: string;
          status: string;
          rejectionReason: string | null;
          uploadedAt: string;
        }[];
        market: BoatMarket;
        boatTypeLabel: string | null;
        listingModels: { listingModelKey: string; label: string }[];
        pricing: { listingModelKey: string; price: number; currency: string }[];
        featureValues: { featureKey: string; value: string | null }[];
        stats: { reservationCount: number; totalRevenue: number; reviewCount: number; averageRating: number | null };
        checklist: { key: string; label: string; pass: boolean; warn: boolean }[];
      };
    }>(`/admin/boats/${id}`),
  updateBoat: (id: string, body: { title?: string; description?: string; boatTypeKey?: string; rulesText?: string; checkInNotes?: string; checkOutNotes?: string }) =>
    request<{ boat: { id: string } }>(`/admin/boats/${id}`, { method: "PATCH", body }),
  updateBoatStatus: (id: string, body: { status: string; rejectionReason?: string }) =>
    request<{ boat: { id: string; status: string; rejectionReason: string | null }; emailSent: boolean }>(
      `/admin/boats/${id}/status`,
      { method: "PATCH", body }
    ),
  updateBoatPricing: (id: string, listingModelKey: string, body: { price: number; currency: string }) =>
    request<{ ok: boolean }>(`/admin/boats/${id}/pricing/${listingModelKey}`, { method: "PATCH", body }),
  getBoatDocumentUrl: (boatId: string, documentId: string) =>
    request<{ url: string; expiresIn: number }>(`/admin/boats/${boatId}/documents/${documentId}/url`),
  reviewBoatDocument: (boatId: string, documentId: string, body: { status: "APPROVED" | "REJECTED"; rejectionReason?: string }) =>
    request<{ document: { id: string; status: string } }>(`/admin/boats/${boatId}/documents/${documentId}`, { method: "PATCH", body }),
  deleteBoatPhoto: (boatId: string, photoId: string) =>
    request<{ deleted: string }>(`/admin/boats/${boatId}/photos/${photoId}`, { method: "DELETE" }),
  reorderBoatPhotos: (boatId: string, photos: { id: string; sortOrder: number }[]) =>
    request<{ ok: boolean }>(`/admin/boats/${boatId}/photos/reorder`, { method: "PATCH", body: { photos } }),
  setBoatPhotoCover: (boatId: string, photoId: string) =>
    request<{ ok: boolean }>(`/admin/boats/${boatId}/photos/${photoId}/cover`, { method: "PATCH", body: {} }),
  getTranslation: (type: TranslatedType, id: string, locale: TranslationLocale) =>
    request<ListingTranslationView>(`/admin/${type}/${id}/translations/${locale}`),
  /** A text is a correction the automatic translation keeps its hands off; null hands the field back. */
  saveTranslation: (type: TranslatedType, id: string, locale: TranslationLocale, fields: Record<string, string | null>) =>
    request<ListingTranslationView>(`/admin/${type}/${id}/translations/${locale}`, { method: "PUT", body: { fields } }),
  runTranslation: (type: TranslatedType, id: string, locale: TranslationLocale) =>
    request<{ result: "ready" | "failed" | "busy" | "skipped"; translation: ListingTranslationView }>(
      `/admin/${type}/${id}/translations/${locale}/run`,
      { method: "POST", body: {} }
    ),
  countMissingTranslations: (type: TranslatedType, locale: TranslationLocale) =>
    request<{ missing: number }>(`/admin/translations/${type}/${locale}/missing`),
  translateMissing: (type: TranslatedType, locale: TranslationLocale) =>
    request<{ ready: number; failed: number; remaining: number }>(`/admin/translations/${type}/${locale}/missing`, { method: "POST", body: {} }),
  bulkBoatStatus: (body: { ids: string[]; status: string; rejectionReason?: string }) =>
    request<{ updated: number; skipped: { id: string; reason: string }[] }>("/admin/boats/bulk-status", { method: "POST", body }),
  bulkDeleteBoats: (ids: string[]) =>
    request<{ deleted: number }>("/admin/boats/bulk", { method: "DELETE", body: { ids } }),

  // --- Calendars ---
  /** All boats' requests and bookings touching the given days ("YYYY-MM-DD"). */
  getCalendar: (from: string, to: string) =>
    request<{ bookings: (CalendarBooking & { boatTitle: string | null })[] }>(`/admin/calendar?from=${from}&to=${to}`),
  getBoatCalendar: (boatId: string) => request<BoatCalendarData>(`/admin/boats/${boatId}/calendar`),

  // --- Experiences ---
  listExperiences: (
    query: {
      status?: string;
      category?: string;
      search?: string;
      page?: number;
      limit?: number;
    } = {}
  ) => {
    const params = new URLSearchParams();
    if (query.status) params.set("status", query.status);
    if (query.category) params.set("category", query.category);
    if (query.search) params.set("search", query.search);
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    const qs = params.toString();
    return request<{
      items: {
        id: string;
        title: string;
        status: string;
        category: string | null;
        coverPhotoUrl: string;
        createdAt: string;
        updatedAt: string;
        captain: { id: string; email: string | null; fullName: string | null };
      }[];
      total: number;
      page: number;
      limit: number;
    }>(`/admin/experiences${qs ? `?${qs}` : ""}`);
  },
  getExperience: (id: string) =>
    request<{
      experience: {
        id: string;
        status: string;
        category: string | null;
        title: string;
        referenceCode: string | null;
        shortDescription: string;
        fullDescription: string;
        highlights: string[];
        planSteps?: { title: string; text: string | null; photoUrl: string | null }[];
        keywords: string[];
        included: string[];
        notIncluded: string[];
        notAllowed: string[];
        toBring: string[];
        knowBeforeYouGo: string[];
        emergencyContactPhone: string | null;
        durationMinutes: number;
        meetingPoint: string;
        meetingTime: string;
        endPoint: string;
        isSameEndPoint: boolean;
        languages: string[];
        minParticipants: number;
        maxParticipants: number;
        minAge: number | null;
        requiredEquipment: string[];
        accessibilityInfo: string | null;
        accessibilityOptions: string[];
        basePrice: number | string;
        currency: string;
        pricingType: string;
        childDiscountPercent: number | null;
        ageGroups?: ExperienceAgeGroup[] | null;
        pickupOffered?: boolean;
        pickupAreas?: string | null;
        pickupFee?: number | string | null;
        pickupZone?: ExperiencePickupZone | null;
        cancellationPolicy: string;
        cancellationPolicyText: string | null;
        coverPhotoUrl: string;
        photoUrls: string[];
        videoUrl: string | null;
        reviewNote: string | null;
        reviewedAt: string | null;
        createdAt: string;
        updatedAt: string;
        captain: { id: string; email: string | null; fullName: string | null; phone: string | null };
      };
    }>(`/admin/experiences/${id}`),
  updateExperienceStatus: (
    id: string,
    body: { status: "APPROVED" | "CHANGES_REQUESTED" | "REJECTED"; note?: string }
  ) =>
    request<{ experience: { id: string; status: string; reviewNote: string | null; reviewedAt: string | null } }>(
      `/admin/experiences/${id}/status`,
      { method: "PATCH", body }
    ),

  // --- Owner (Profile) Users ---
  listUsers: (query: { search?: string; status?: string; location?: string; page?: number; limit?: number } = {}) => {
    const params = new URLSearchParams();
    if (query.search) params.set("search", query.search);
    if (query.location) params.set("location", query.location);
    if (query.status) params.set("status", query.status);
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    const qs = params.toString();
    return request<{
      items: {
        id: string;
        email: string | null;
        fullName: string | null;
        phone: string | null;
        companyName: string | null;
        address: string | null;
        role: string;
        badge: string | null;
        isVerified: boolean;
        createdAt: string;
        /** False while a captain opened by the team has not set a password yet. */
        activated: boolean;
        _count: { boats: number };
      }[];
      total: number;
      page: number;
      limit: number;
    }>(`/admin/users${qs ? `?${qs}` : ""}`);
  },
  getOwner: (id: string) =>
    request<{
      profile: {
        id: string;
        email: string | null;
        fullName: string | null;
        phone: string | null;
        companyName: string | null;
        address: string | null;
        role: string;
        badge: string | null;
        isVerified: boolean;
        createdAt: string;
        updatedAt: string;
        boats: {
          id: string;
          title: string | null;
          status: string;
          boatTypeKey: string | null;
          createdAt: string;
          bookingCount: number;
          reviewCount: number;
          avgRating: number | null;
        }[];
        stats: {
          boatCount: number;
          totalRevenue: number;
          totalCommission: number;
          totalNetAmount: number;
          bookingCount: number;
          avgRating: number | null;
        };
        recentPayments: {
          id: string;
          boatName: string;
          amount: number;
          commission: number;
          netAmount: number;
          currency: string;
          status: string;
          createdAt: string;
        }[];
      };
    }>(`/admin/users/${id}`),
  suspendUser: (id: string, suspend: boolean) =>
    request<{ profile: { id: string; email: string | null; isVerified: boolean } }>(
      `/admin/users/${id}/suspend`,
      { method: "PATCH", body: { suspend } }
    ),
  setOwnerBadge: (id: string, badge: string | null) =>
    request<{ profile: { id: string; email: string | null; badge: string | null } }>(
      `/admin/users/${id}/badge`,
      { method: "PATCH", body: { badge } }
    ),
  warnOwner: (id: string, message: string) =>
    request<{ emailSent: boolean }>(`/admin/users/${id}/warn`, { method: "POST", body: { message } }),

  // --- Captain accounts opened by the team ---
  createCaptain: (body: CaptainInput) =>
    request<{ profile: CaptainProfile; activated: boolean }>("/admin/captains", { method: "POST", body }),
  updateCaptain: (id: string, body: Partial<CaptainInput>) =>
    request<{ profile: CaptainProfile; activated: boolean }>(`/admin/captains/${id}`, { method: "PATCH", body }),
  getCaptainAccount: (id: string) => request<CaptainAccount>(`/admin/captains/${id}/account`),
  inviteCaptain: (id: string, note?: string) =>
    request<{ emailSent: boolean; expiresAt: string }>(`/admin/captains/${id}/invite`, {
      method: "POST",
      body: { note: note?.trim() || undefined },
    }),
  /** Starts an empty listing owned by the captain; the wizard fills it in. */
  /** `place`: where the captain is; the new draft starts there. */
  createBoatForCaptain: (captainId: string, market: BoatMarket, place?: PickedPlace | null) =>
    request<{ id: string; ownerId: string }>(`/admin/captains/${captainId}/boats`, { method: "POST",
      body: { market, ...(place?.latitude != null && place.longitude != null ? { location: place } : {}) },
    }),
  /** The site's popular locations. */
  getPublicDestinations: () => request<{ items: PublicDestination[] }>("/public/destinations"),

  // --- Guest Users ---
  listGuests: (query: { search?: string; page?: number; limit?: number } = {}) => {
    const params = new URLSearchParams();
    if (query.search) params.set("search", query.search);
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    return request<{ items: GuestSummary[]; total: number; page: number; limit: number }>(`/admin/users/guests?${params}`);
  },
  /** `id` is any booking of the guest, so no e-mail address ends up in the page address. */
  getGuest: (id: string) =>
    request<{
      guest: GuestSummary;
      bookings: {
        id: string;
        startDate: string;
        endDate: string;
        guestCount: number;
        totalPrice: number | null;
        currency: string;
        status: string;
        boat: { id: string; title: string | null };
      }[];
    }>(`/admin/users/guests/${id}`),

  listBrands: (category?: BoatBrandCategory) => {
    const qs = category ? `?category=${encodeURIComponent(category)}` : "";
    return request<{ items: BoatBrandDTO[] }>(`/admin/boat-brands${qs}`);
  },
  createBrand: (body: { name: string; category: BoatBrandCategory; logoUrl?: string | null }) =>
    request<BoatBrandDTO>("/admin/boat-brands", { method: "POST", body }),
  listModels: (brandId: string) =>
    request<{ items: BoatModelDTO[] }>(`/admin/boat-brands/${brandId}/models`),
  createModel: (body: { brandId: string; name: string; notes?: string | null }) =>
    request<BoatModelDTO>("/admin/boat-models", { method: "POST", body }),

  listRequests: (status = "PENDING") =>
    request<{ items: BrandModelRequestDTO[] }>(
      `/admin/brand-model-requests?status=${encodeURIComponent(status)}`
    ),
  approveRequest: (id: string, category?: BoatBrandCategory) =>
    request<BrandModelRequestDTO>(`/admin/brand-model-requests/${id}/approve`, {
      method: "POST",
      body: category ? { category } : {},
    }),
  rejectRequest: (id: string) =>
    request<BrandModelRequestDTO>(`/admin/brand-model-requests/${id}/reject`, {
      method: "POST",
      body: {},
    }),

  // --- Dashboard ---
  getDashboard: () =>
    request<{
      stats: {
        totalProfiles: number;
        totalOwners: number;
        activeListings: number;
        pendingListings: number;
        pendingExperiences: number;
        suspendedListings: number;
        totalBookings: number;
        pendingBookings: number;
        approvedBookings: number;
        cancelledBookings: number;
        todayBookings: number;
        /** Money figures only for roles that may read finance (see `access`). */
        totalRevenue?: number;
        platformCommission?: number;
        cancellationRate: number;
        commissionRate?: number;
        pendingVerifications: number;
        pendingSupportTickets: number;
        pendingKycDocs: number;
      };
      recentActivity: { id: string; action: string; targetType: string | null; targetId: string | null; createdAt: string; admin: { fullName: string; email: string } }[];
      weeklyTrend: { date: string; count: number; revenue: number; commission: number }[];
      access: { finance: boolean; audit: boolean };
    }>("/admin/dashboard"),

  // --- Reservations ---
  listReservations: (query: { status?: string; search?: string; dateFrom?: string; dateTo?: string; page?: number; limit?: number } = {}) => {
    const params = new URLSearchParams();
    if (query.status) params.set("status", query.status);
    if (query.search) params.set("search", query.search);
    if (query.dateFrom) params.set("dateFrom", query.dateFrom);
    if (query.dateTo) params.set("dateTo", query.dateTo);
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    const qs = params.toString();
    return request<{
      items: {
        id: string;
        guestName: string | null;
        guestEmail: string | null;
        guestPhone: string | null;
        guestCount: number | null;
        rentalType: string;
        startDate: string;
        endDate: string | null;
        startTime: string | null;
        endTime: string | null;
        totalPrice: number | null;
        currency: string | null;
        status: string;
        rejectionNote: string | null;
        createdAt: string;
        boat: { id: string; title: string | null; owner: { id: string; fullName: string | null; email: string | null } };
        bookingPayment: { status: string; amount: number; currency: string } | null;
      }[];
      total: number;
      page: number;
      limit: number;
    }>(`/admin/reservations${qs ? `?${qs}` : ""}`);
  },
  getReservation: (id: string) =>
    request<{
      booking: {
        id: string;
        guestName: string | null;
        guestEmail: string | null;
        guestPhone: string | null;
        guestCount: number | null;
        rentalType: string;
        startDate: string;
        endDate: string | null;
        startTime: string | null;
        endTime: string | null;
        totalPrice: number | null;
        currency: string | null;
        message: string | null;
        status: string;
        rejectionNote: string | null;
        estimatedPrice: number | null;
        estimateLines: { label: string; amount: number }[] | null;
        respondBy: string | null;
        closedBy: string | null;
        reviews: { author: "GUEST" | "CAPTAIN"; rating: number; comment: string | null; createdAt: string; hiddenAt: string | null }[];
        createdAt: string;
        updatedAt: string;
        boat: {
          id: string;
          title: string | null;
          boatTypeKey: string | null;
          owner: { id: string; fullName: string | null; email: string | null; phone: string | null };
        };
        bookingPayment: {
          id: string;
          amount: number;
          commission: number;
          netAmount: number;
          currency: string;
          status: string;
          method: string | null;
          paidAt: string | null;
          payoutAt: string | null;
          invoiceUrl: string | null;
          note: string | null;
          createdAt: string;
        } | null;
        guestConversation: { id: string } | null;
      };
    }>(`/admin/reservations/${id}`),
  cancelReservation: (id: string, note?: string) =>
    request<{ booking: { id: string; status: string; rejectionNote: string | null } }>(
      `/admin/reservations/${id}/cancel`,
      { method: "PATCH", body: { note } }
    ),
  refundReservation: (id: string, note?: string) =>
    request<{ booking: { id: string; status: string }; payment: { id: string; status: string; amount: number; currency: string } }>(
      `/admin/reservations/${id}/refund`,
      { method: "POST", body: { note } }
    ),

  // --- Finance ---
  listPayments: (query: { status?: string; search?: string; dateFrom?: string; dateTo?: string; page?: number; limit?: number } = {}) => {
    const params = new URLSearchParams();
    if (query.status) params.set("status", query.status);
    if (query.search) params.set("search", query.search);
    if (query.dateFrom) params.set("dateFrom", query.dateFrom);
    if (query.dateTo) params.set("dateTo", query.dateTo);
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    const qs = params.toString();
    return request<{
      items: {
        id: string;
        bookingId: string;
        captainId: string;
        guestName: string;
        guestEmail: string;
        boatName: string;
        amount: number;
        commission: number;
        netAmount: number;
        currency: string;
        status: string;
        method: string | null;
        paidAt: string | null;
        payoutAt: string | null;
        note: string | null;
        createdAt: string;
        booking: {
          id: string;
          startDate: string;
          endDate: string | null;
          rentalType: string;
          status: string;
          boat: { id: string; title: string | null; ownerId: string; owner: { id: string; fullName: string | null; email: string | null } };
        };
      }[];
      total: number;
      page: number;
      limit: number;
      summary: {
        totalRevenue: number;
        totalCommission: number;
        totalNetAmount: number;
        globalCommissionRate: number;
        payoutCount: number;
      };
    }>(`/admin/finance/payments${qs ? `?${qs}` : ""}`);
  },
  approvePayoutPayment: (id: string, body: { action: "approve" | "delay"; note?: string }) =>
    request<{ payment: { id: string; status: string; payoutAt: string | null; note: string | null } }>(
      `/admin/finance/payments/${id}/payout`,
      { method: "PATCH", body }
    ),
  markPaymentPaid: (id: string) =>
    request<{ payment: { id: string; status: string } }>(`/admin/finance/payments/${id}/mark-paid`, { method: "PATCH", body: {} }),
  refundPayment: (id: string, note?: string) =>
    request<{ payment: { id: string; status: string; amount: number; currency: string }; booking: { id: string; status: string } }>(
      `/admin/finance/payments/${id}/refund`,
      { method: "POST", body: { note } }
    ),
  getCommissionRates: () =>
    request<{
      globalRate: number;
      /** What bookings are really charged today; the saved rates are not applied yet. */
      appliedRate: number;
      overrides: { ownerId: string; rate: number; owner: { id: string; fullName: string | null; email: string | null } | undefined }[];
    }>("/admin/finance/commission-rates"),
  setGlobalCommission: (rate: number) =>
    request<{ rate: number }>("/admin/finance/commission-rates/global", { method: "PATCH", body: { rate } }),
  setOwnerCommission: (ownerId: string, rate: number) =>
    request<{ ownerId: string; rate: number }>(`/admin/users/${ownerId}/commission`, {
      method: "PATCH",
      body: { rate },
    }),
  removeOwnerCommission: (ownerId: string) =>
    request<{ ok: boolean }>(`/admin/users/${ownerId}/commission`, { method: "DELETE" }),
  getFinanceReports: (query: { period?: string; dateFrom?: string; dateTo?: string } = {}) => {
    const params = new URLSearchParams();
    if (query.period) params.set("period", query.period);
    if (query.dateFrom) params.set("dateFrom", query.dateFrom);
    if (query.dateTo) params.set("dateTo", query.dateTo);
    const qs = params.toString();
    return request<{
      trend: { date: string; revenue: number; commission: number; net: number; count: number; refunds: number }[];
      methodBreakdown: { method: string; count: number; amount: number }[];
      totals: { revenue: number; commission: number; net: number; count: number };
      period: string;
      dateFrom: string;
      dateTo: string;
    }>(`/admin/finance/reports${qs ? `?${qs}` : ""}`);
  },
  getFinanceReportsExportUrl: (query: { dateFrom?: string; dateTo?: string } = {}) => {
    const params = new URLSearchParams();
    if (query.dateFrom) params.set("dateFrom", query.dateFrom);
    if (query.dateTo) params.set("dateTo", query.dateTo);
    const qs = params.toString();
    return `${V1}/admin/finance/reports/export${qs ? `?${qs}` : ""}`;
  },

  // --- Sign-ups: boat owners and affiliates ---
  listSignups: (type: SignupType, page = 1) =>
    request<{ items: (OwnerSignup | AffiliateSignup)[]; total: number; page: number; limit: number }>(
      `/admin/signups?type=${type}&page=${page}`
    ),
  getSignupFeed: (since: string) =>
    request<SignupFeed>(`/admin/signups/feed?since=${encodeURIComponent(since)}`),

  // --- E-mail lists of the website ---
  listSubscribers: (source: SubscriberSource, page = 1) =>
    request<{
      items: { id: string; email: string; createdAt: string }[];
      counts: Record<SubscriberSource, number>;
      total: number;
      page: number;
      limit: number;
    }>(`/admin/subscribers?source=${source}&page=${page}`),

  // --- Support Tickets ---
  listTickets: (query: { status?: string; priority?: string; search?: string; assignedTo?: string; page?: number; limit?: number } = {}) => {
    const params = new URLSearchParams();
    if (query.status) params.set("status", query.status);
    if (query.priority) params.set("priority", query.priority);
    if (query.search) params.set("search", query.search);
    if (query.assignedTo) params.set("assignedTo", query.assignedTo);
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    const qs = params.toString();
    return request<{
      items: {
        id: string;
        subject: string;
        status: string;
        priority: string;
        guestEmail: string;
        guestName: string;
        guestPhone: string | null;
        resolvedAt: string | null;
        createdAt: string;
        updatedAt: string;
        assignedTo: { id: string; fullName: string; email: string } | null;
        user: { id: string; name: string; email: string } | null;
        _count: { messages: number; notes: number };
      }[];
      total: number;
      page: number;
      limit: number;
      counts: Record<string, number>;
    }>(`/admin/support/tickets${qs ? `?${qs}` : ""}`);
  },
  getTicket: (id: string) =>
    request<{
      ticket: {
        id: string;
        subject: string;
        status: string;
        priority: string;
        guestEmail: string;
        guestName: string;
        guestPhone: string | null;
        resolvedAt: string | null;
        createdAt: string;
        updatedAt: string;
        assignedTo: { id: string; fullName: string; email: string } | null;
        user: { id: string; name: string; email: string } | null;
        _count: { messages: number; notes: number };
        messages: { id: string; fromAdmin: boolean; body: string; createdAt: string; admin: { id: string; fullName: string } | null }[];
        notes: { id: string; body: string; createdAt: string; admin: { id: string; fullName: string } }[];
      };
    }>(`/admin/support/tickets/${id}`),
  updateTicket: (id: string, body: { status?: string; priority?: string; assignedToId?: string | null }) =>
    request<{ ticket: { id: string; status: string; priority: string } }>(
      `/admin/support/tickets/${id}`,
      { method: "PATCH", body }
    ),
  assignTicketToMe: (id: string) =>
    request<{ ticket: { id: string; status: string; assignedTo: { id: string; fullName: string } | null } }>(
      `/admin/support/tickets/${id}/assign-me`,
      { method: "POST", body: {} }
    ),
  replyTicket: (id: string, body: string, sendEmail = true) =>
    request<{ message: { id: string; fromAdmin: boolean; body: string; createdAt: string; admin: { id: string; fullName: string } | null }; emailSent: boolean }>(
      `/admin/support/tickets/${id}/reply`,
      { method: "POST", body: { body, sendEmail } }
    ),
  addTicketNote: (id: string, body: string) =>
    request<{ note: { id: string; body: string; createdAt: string; admin: { id: string; fullName: string } } }>(
      `/admin/support/tickets/${id}/notes`,
      { method: "POST", body: { body } }
    ),
  deleteTicketNote: (ticketId: string, noteId: string) =>
    request<{ deleted: boolean }>(`/admin/support/tickets/${ticketId}/notes/${noteId}`, { method: "DELETE" }),
  createTicketAdmin: (body: { subject: string; body: string; guestEmail: string; guestName: string; guestPhone?: string; priority?: string }) =>
    request<{ ticket: { id: string; subject: string; status: string } }>(
      `/admin/support/tickets/admin-create`,
      { method: "POST", body }
    ),
  listConversationReports: (query: { status?: string; page?: number; limit?: number } = {}) => {
    const params = new URLSearchParams();
    if (query.status) params.set("status", query.status);
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    const qs = params.toString();
    return request<{ items: ConversationReportRow[]; total: number; page: number; limit: number }>(
      `/admin/reports/conversations${qs ? `?${qs}` : ""}`
    );
  },
  setConversationReportStatus: (id: string, status: ConversationReportRow["status"]) =>
    request<{ id: string; status: string }>(`/admin/reports/conversations/${id}`, { method: "PATCH", body: { status } }),
  listTemplates: (category?: string) => {
    const qs = category ? `?category=${encodeURIComponent(category)}` : "";
    return request<{
      templates: { id: string; name: string; body: string; category: string | null; createdAt: string; updatedAt: string }[];
    }>(`/admin/support/templates${qs}`);
  },
  createTemplate: (body: { name: string; body: string; category?: string }) =>
    request<{ template: { id: string; name: string; body: string; category: string | null } }>(
      `/admin/support/templates`,
      { method: "POST", body }
    ),
  updateTemplate: (id: string, body: { name?: string; body?: string; category?: string | null }) =>
    request<{ template: { id: string; name: string; body: string; category: string | null } }>(
      `/admin/support/templates/${id}`,
      { method: "PATCH", body }
    ),
  deleteTemplate: (id: string) =>
    request<{ deleted: boolean }>(`/admin/support/templates/${id}`, { method: "DELETE" }),

  // --- Settings ---
  getSettings: () =>
    request<{ settings: { key: string; value: string; isSet: boolean; isSensitive: boolean; updatedAt: string | null }[] }>("/admin/settings"),
  updateSetting: (key: string, value: string) =>
    request<{ setting: { key: string; value: string; isSet: boolean; isSensitive: boolean } }>(`/admin/settings/${key}`, {
      method: "PUT",
      body: { value },
    }),
  bulkUpdateSettings: (settings: Record<string, string>) =>
    request<{ updated: number }>("/admin/settings", { method: "PATCH", body: { settings } }),

  // --- Feature Flags ---
  listFeatureFlags: () =>
    request<{
      flags: { name: string; label: string; description: string; enabled: boolean; isDefault: boolean }[];
    }>("/admin/feature-flags"),
  toggleFeatureFlag: (name: string, enabled: boolean) =>
    request<{ name: string; enabled: boolean }>(`/admin/feature-flags/${name}`, {
      method: "PATCH",
      body: { enabled },
    }),

  // --- Admin User Management ---
  listAdmins: (query: { role?: string; active?: boolean; page?: number; limit?: number } = {}) => {
    const params = new URLSearchParams();
    if (query.role) params.set("role", query.role);
    if (query.active !== undefined) params.set("active", String(query.active));
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    const qs = params.toString();
    return request<{
      items: {
        id: string;
        email: string;
        fullName: string;
        role: string;
        isActive: boolean;
        createdAt: string;
        updatedAt: string;
        _count: { auditLogs: number };
      }[];
      total: number;
      page: number;
      limit: number;
    }>(`/admin/admins${qs ? `?${qs}` : ""}`);
  },
  createAdmin: (body: { email: string; fullName: string; password: string; role?: string }) =>
    request<{ admin: { id: string; email: string; fullName: string; role: string } }>(
      "/admin/admins",
      { method: "POST", body }
    ),
  updateAdmin: (id: string, body: { fullName?: string; role?: string; isActive?: boolean; password?: string }) =>
    request<{ admin: { id: string; email: string; fullName: string; role: string; isActive: boolean } }>(
      `/admin/admins/${id}`,
      { method: "PATCH", body }
    ),
  deactivateAdmin: (id: string) =>
    request<{ deactivated: boolean }>(`/admin/admins/${id}`, { method: "DELETE" }),

  // --- KYC ---
  listKycDocuments: (query: { status?: string; page?: number; limit?: number } = {}) => {
    const params = new URLSearchParams();
    if (query.status) params.set("status", query.status);
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    const qs = params.toString();
    return request<{
      items: {
        id: string;
        type: string;
        status: string;
        publicUrl: string | null;
        notes: string | null;
        reviewedAt: string | null;
        createdAt: string;
        updatedAt: string;
        profile: { id: string; fullName: string | null; email: string | null; kycStatus: string | null };
        reviewedBy: { id: string; fullName: string } | null;
      }[];
      total: number;
      page: number;
      limit: number;
      pendingCount: number;
    }>(`/admin/kyc${qs ? `?${qs}` : ""}`);
  },
  reviewKycDocument: (id: string, body: { status: "VERIFIED" | "REJECTED" | "PENDING"; notes?: string }) =>
    request<{ doc: { id: string; status: string; notes: string | null } }>(
      `/admin/kyc/${id}`,
      { method: "PATCH", body }
    ),
  getKycProfile: (profileId: string) =>
    request<{
      profile: { id: string; fullName: string | null; email: string | null; kycStatus: string | null };
      docs: { id: string; type: string; status: string; publicUrl: string | null; notes: string | null; createdAt: string }[];
    }>(`/admin/kyc/profiles/${profileId}`),

  // --- Map ---
  getMapBoats: () =>
    request<{
      boats: {
        id: string;
        title: string | null;
        boatTypeKey: string | null;
        latitude: number | null;
        longitude: number | null;
        city: string | null;
        country: string | null;
        locationLabel: string | null;
        owner: { id: string; fullName: string | null; email: string | null };
        reviewCount: number;
        bookingCount: number;
      }[];
      total: number;
      withCoords: number;
      byCountry: { country: string; count: number }[];
      byCity: { city: string; count: number }[];
    }>("/admin/map/boats"),

  // --- Reviews ---
  listReviews: (query: { search?: string; minRating?: number; maxRating?: number; hidden?: boolean; reported?: boolean; page?: number; limit?: number } = {}) => {
    const params = new URLSearchParams();
    if (query.search) params.set("search", query.search);
    if (query.minRating !== undefined) params.set("minRating", String(query.minRating));
    if (query.maxRating !== undefined) params.set("maxRating", String(query.maxRating));
    if (query.hidden !== undefined) params.set("hidden", String(query.hidden));
    if (query.reported !== undefined) params.set("reported", String(query.reported));
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    const qs = params.toString();
    return request<{
      items: {
        id: string;
        rating: number;
        comment: string | null;
        isHidden: boolean;
        reportCount: number;
        ownerResponse: string | null;
        ownerResponseApproved: boolean;
        createdAt: string;
        customer: { id: string; name: string; email: string };
        boat: { id: string; title: string | null; owner: { id: string; fullName: string | null; email: string | null } };
      }[];
      total: number;
      page: number;
      limit: number;
      reportedCount: number;
    }>(`/admin/reviews${qs ? `?${qs}` : ""}`);
  },
  getReview: (id: string) =>
    request<{
      review: {
        id: string;
        rating: number;
        comment: string | null;
        isHidden: boolean;
        reportCount: number;
        ownerResponse: string | null;
        ownerResponseApproved: boolean;
        createdAt: string;
        customer: { id: string; name: string; email: string };
        boat: { id: string; title: string | null; owner: { id: string; fullName: string | null; email: string | null } };
        reservation: { id: string; startDate: string; endDate: string; guests: number; status: string } | null;
      };
    }>(`/admin/reviews/${id}`),
  setReviewVisibility: (id: string, hidden: boolean) =>
    request<{ review: { id: string; isHidden: boolean } }>(
      `/admin/reviews/${id}/visibility`,
      { method: "PATCH", body: { hidden } }
    ),
  /** The guest's review of a booking, on the boat's page of the website. */
  setGuestReviewVisibility: (bookingId: string, hidden: boolean) =>
    request<{ hidden: boolean }>(`/admin/reservations/${bookingId}/guest-review`, { method: "PATCH", body: { hidden } }),
  deleteReview: (id: string) =>
    request<{ deleted: boolean }>(`/admin/reviews/${id}`, { method: "DELETE" }),
  clearReviewReport: (id: string) =>
    request<{ review: { id: string; reportCount: number } }>(`/admin/reviews/${id}/report`, { method: "DELETE" }),
  warnReviewer: (id: string, message: string) =>
    request<{ emailSent: boolean }>(`/admin/reviews/${id}/warn`, { method: "POST", body: { message } }),
  approveOwnerResponse: (id: string) =>
    request<{ review: { id: string; ownerResponse: string | null; ownerResponseApproved: boolean } }>(
      `/admin/reviews/${id}/owner-response/approve`,
      { method: "PATCH", body: {} }
    ),
  removeOwnerResponse: (id: string) =>
    request<{ review: { id: string; ownerResponse: string | null; ownerResponseApproved: boolean } }>(
      `/admin/reviews/${id}/owner-response`,
      { method: "DELETE" }
    ),

  // --- Notifications ---
  // Notification templates
  listNotificationTemplates: () =>
    request<{
      templates: { id: string; name: string; type: string; subject: string; body: string; createdAt: string; updatedAt: string }[];
    }>("/admin/notifications/templates"),
  createNotificationTemplate: (body: { name: string; type?: string; subject: string; body: string }) =>
    request<{ template: { id: string; name: string; type: string; subject: string; body: string } }>(
      "/admin/notifications/templates",
      { method: "POST", body }
    ),
  updateNotificationTemplate: (id: string, body: { name?: string; type?: string; subject?: string; body?: string }) =>
    request<{ template: { id: string; name: string; type: string; subject: string; body: string } }>(
      `/admin/notifications/templates/${id}`,
      { method: "PATCH", body }
    ),
  deleteNotificationTemplate: (id: string) =>
    request<{ deleted: boolean }>(`/admin/notifications/templates/${id}`, { method: "DELETE" }),

  // Broadcast campaigns
  sendBroadcast: (body: { subject: string; message: string; targetGroup?: string; channel?: string; userIds?: string[] }) =>
    request<{ campaignId: string; recipientCount: number; subject: string }>(
      "/admin/notifications/broadcast",
      { method: "POST", body }
    ),
  getRecipientCount: (targetGroup: string) =>
    request<{ count: number; targetGroup: string }>(
      `/admin/notifications/recipient-count?targetGroup=${encodeURIComponent(targetGroup)}`
    ),
  listCampaigns: (query: { page?: number; limit?: number } = {}) => {
    const params = new URLSearchParams();
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    const qs = params.toString();
    return request<{
      items: {
        id: string;
        subject: string;
        channel: string;
        targetGroup: string;
        recipientCount: number;
        sentAt: string;
        admin: { id: string; fullName: string; email: string };
        _count: { deliveries: number };
        openCount: number;
        openRate: number | null;
      }[];
      total: number;
      page: number;
      limit: number;
    }>(`/admin/notifications/campaigns${qs ? `?${qs}` : ""}`);
  },
  getCampaign: (id: string) =>
    request<{
      campaign: {
        id: string;
        subject: string;
        body: string;
        channel: string;
        targetGroup: string;
        recipientCount: number;
        sentAt: string;
        admin: { id: string; fullName: string; email: string };
        deliveries: { id: string; recipientEmail: string; recipientName: string | null; openedAt: string | null; createdAt: string }[];
        openCount: number;
        openRate: number | null;
      };
    }>(`/admin/notifications/campaigns/${id}`),
  // Legacy broadcasts from audit log
  listBroadcasts: (query: { page?: number; limit?: number } = {}) => {
    const params = new URLSearchParams();
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    const qs = params.toString();
    return request<{
      items: { id: string; action: string; metadata: Record<string, unknown> | null; createdAt: string; admin: { fullName: string; email: string } }[];
      total: number;
      page: number;
      limit: number;
    }>(`/admin/notifications/broadcasts${qs ? `?${qs}` : ""}`);
  },

  // --- Audit Log ---
  listAuditLog: (query: { action?: string; adminId?: string; dateFrom?: string; dateTo?: string; page?: number; limit?: number } = {}) => {
    const params = new URLSearchParams();
    if (query.action) params.set("action", query.action);
    if (query.dateFrom) params.set("dateFrom", query.dateFrom);
    if (query.dateTo) params.set("dateTo", query.dateTo);
    if (query.adminId) params.set("adminId", query.adminId);
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    const qs = params.toString();
    return request<{
      items: { id: string; action: string; targetType: string | null; targetId: string | null; metadata: Record<string, unknown> | null; ip: string | null; createdAt: string; admin: { id: string; fullName: string; email: string; role: string } }[];
      total: number;
      page: number;
      limit: number;
    }>(`/admin/audit-log${qs ? `?${qs}` : ""}`);
  },

  // --- Discounts ---
  listDiscounts: (query: DiscountListQuery = {}) => {
    const params = new URLSearchParams();
    if (query.target) params.set("target", query.target);
    if (query.isActive !== undefined) params.set("isActive", String(query.isActive));
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    const qs = params.toString();
    return request<DiscountListResponse>(`/admin/discounts${qs ? `?${qs}` : ""}`);
  },
  createDiscount: (body: CreateDiscountInput) =>
    request<{ discount: DiscountDTO }>("/admin/discounts", { method: "POST", body }),
  updateDiscount: (id: string, body: UpdateDiscountInput) =>
    request<{ discount: DiscountDTO }>(`/admin/discounts/${id}`, { method: "PATCH", body }),
  toggleDiscount: (id: string) =>
    request<{ discount: DiscountDTO }>(`/admin/discounts/${id}/toggle`, { method: "PATCH" }),
  deleteDiscount: (id: string) =>
    request<{ success: boolean }>(`/admin/discounts/${id}`, { method: "DELETE" }),
  listDiscountBoatOptions: (search?: string) => {
    const qs = search ? `?search=${encodeURIComponent(search)}` : "";
    return request<{ items: { id: string; name: string }[] }>(
      `/admin/discounts/boat-options${qs}`
    );
  },
  listDiscountExperienceOptions: (search?: string) => {
    const qs = search ? `?search=${encodeURIComponent(search)}` : "";
    return request<{ items: { id: string; name: string }[] }>(
      `/admin/discounts/experience-options${qs}`
    );
  },
};

export { BoatBrandCategory, BOAT_BRAND_CATEGORY_LABELS };
export type { BoatBrandDTO, BoatModelDTO, BrandModelRequestDTO, CreateBrandModelRequestInput };

export interface CaptainInput {
  fullName: string;
  email: string;
  phone?: string;
  companyName?: string;
  address?: string;
  language?: "tr" | "en";
}

export interface CaptainProfile {
  id: string;
  email: string | null;
  fullName: string | null;
  phone: string | null;
  companyName: string | null;
  address: string | null;
  language: string | null;
  role: string;
  isVerified: boolean;
  createdAt: string;
}

export interface CaptainAccount {
  /** The captain has set a password (signed in at least once). */
  activated: boolean;
  suspended: boolean;
  canInvite: boolean;
  lastInvite: { sentAt: string; by: string; emailSent: boolean; expiresAt: string | null } | null;
  lastSessionAt: string | null;
}

/** Admin roles that may open captain accounts and list boats for captains (see the API). */
export const CAPTAIN_MANAGER_ROLES = ["SUPER_ADMIN", "ADMIN"];
