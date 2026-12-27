import type { PublicDestination } from "@ahoy/ui";
import { getAccessToken } from "./auth/token-store";
import { refreshSession } from "./auth/client";
import { notifySessionExpired } from "./auth/session-events";
import { supabase } from "./supabase";
import { boatTypeToBrandCategory } from "@ahoy/shared";
import { ApiError } from "@ahoy/boat-wizard/api";
import type {
  BoatListItem,
  OnboardingConfig,
  ResolvedOnboardingConfig,
  SerializedBoat,
  UploadUrlResponse,
} from "./types";

import type { ValidationFieldError } from "@ahoy/shared";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const V1 = `${BASE}/api/v1`;

// One ApiError class for the app and the shared boat wizard (`instanceof` checks).
export { ApiError };

async function authHeader(): Promise<Record<string, string>> {
  const token = getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean; retry?: boolean } = {}
): Promise<T> {
  const { method = "GET", body, auth = true, retry = true } = options;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth) Object.assign(headers, await authHeader());

  const res = await fetch(`${V1}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });

  if (res.status === 401 && auth && retry) {
    const hadToken = !!getAccessToken();
    if (hadToken) {
      const refreshed = await refreshSession();
      if (refreshed) {
        return request<T>(path, { ...options, retry: false });
      }
      notifySessionExpired();
      throw new ApiError(401, "Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.", {
        code: "SESSION_EXPIRED",
      });
    }
    throw new ApiError(401, "Bu işlem için giriş yapmanız gerekiyor.", {
      code: "UNAUTHORIZED",
    });
  }

  if (res.status === 401 && auth) {
    throw new ApiError(401, "Bu işlem için giriş yapmanız gerekiyor.", {
      code: "UNAUTHORIZED",
    });
  }

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;

  if (!res.ok) {
    const message =
      (data && (data.message || data.error)) || `Request failed (${res.status})`;
    const fields = Array.isArray(data?.fields)
      ? (data.fields as ValidationFieldError[])
      : undefined;
    throw new ApiError(res.status, message, {
      code: data?.code,
      fields,
      details: data?.details,
    });
  }
  return data as T;
}

/** One published destination as /public/destinations lists it (fields the panel uses). */
export const api = {
  // ---- Password reset (no auth) ----
  forgotPassword: (email: string) =>
    request<{ ok: true }>("/auth/forgot-password", { method: "POST", body: { email }, auth: false }),
  resetPassword: (token: string, password: string) =>
    request<{ ok: true }>("/auth/reset-password", { method: "POST", body: { token, password }, auth: false }),

  /** Sign-up form: can the address's domain receive mail? DNS only, no mail is sent. */
  checkEmailDomain: (email: string) =>
    request<{ status: "ok" | "no-mail" | "unknown" }>("/auth/email-check", {
      method: "POST",
      body: { email },
      auth: false,
    }),

  // ---- Account invitation (accounts opened by the Ahoy team; no auth) ----
  inspectInvite: (token: string) =>
    request<{ email: string; fullName: string | null }>("/auth/invite/inspect", {
      method: "POST",
      body: { token },
      auth: false,
    }),
  activateAccount: (token: string, password: string) =>
    request<{ ok: true; email: string }>("/auth/activate", {
      method: "POST",
      body: { token, password, acceptTerms: true },
      auth: false,
    }),

  // ---- Public config (no auth) ----
  getConfig: (listingModelKeys?: string[]) => {
    const qs =
      listingModelKeys && listingModelKeys.length > 0
        ? `?listingModelKeys=${encodeURIComponent(listingModelKeys.join(","))}`
        : "";
    return request<OnboardingConfig | ResolvedOnboardingConfig>(
      `/onboarding/config${qs}`,
      { auth: false }
    );
  },

  // ---- Owner boats ----
  myBoats: () => request<{ items: BoatListItem[] }>("/boats/mine"),
  getBoat: (id: string) => request<SerializedBoat>(`/boats/${id}`),
  /** `market`: the captain's answer to "İstanbul mu, Ege ve Akdeniz mi?" on the first screen. */
  createBoat: (market?: import("@ahoy/shared").BoatMarket) =>
    request<SerializedBoat>("/boats", { method: "POST", body: market ? { market } : undefined }),
  updateIstanbulProfile: (id: string, body: import("@ahoy/shared").IstanbulProfilePatch) =>
    request<SerializedBoat>(`/boats/${id}/istanbul-profile`, { method: "PUT", body }),
  writeListingText: (id: string) =>
    request<import("@ahoy/shared").ListingTextDTO>(`/boats/${id}/listing-text`, { method: "POST", body: {} }),

  updateListingModel: (
    id: string,
    body: { listingModelKeys: string[]; approvalType: "INSTANT" | "MANUAL" }
  ) => request<SerializedBoat>(`/boats/${id}/listing-model`, { method: "PUT", body }),

  patchBoatDraft: (
    id: string,
    body: { step: import("@ahoy/shared").OnboardingStep; data: Record<string, unknown> }
  ) => request<SerializedBoat>(`/boats/${id}/draft`, { method: "PATCH", body }),

  updateBoatTypeFeatures: (
    id: string,
    body: {
      boatTypeKey: string;
      features: { key: string; value?: string | null }[];
      noCrewMembers?: boolean;
      engineType?: import("@ahoy/shared").EngineType | null;
      cabinConfigurations?: import("@ahoy/shared").CabinConfigurationInput[];
    }
  ) =>
    request<SerializedBoat>(`/boats/${id}/boat-type-features`, {
      method: "PUT",
      body,
    }),

  updateAmenities: (
    id: string,
    body: {
      amenities: {
        amenityKey: string;
        isIncluded?: boolean;
        isExtra?: boolean;
        extraPrice?: number | null;
        currency?: string | null;
      }[];
    }
  ) => request<SerializedBoat>(`/boats/${id}/amenities`, { method: "PUT", body }),

  updateLocation: (
    id: string,
    body: { features: { key: string; value?: string | null }[] }
  ) => request<SerializedBoat>(`/boats/${id}/location`, { method: "PUT", body }),

  /** Published destinations (the website's popular locations), in the admin's order. */
  getPublicDestinations: () =>
    request<{ items: PublicDestination[] }>("/public/destinations", { auth: false }),

  /** Marina/city names other captains have already typed — powers the location search's suggestion list. */
  getLocationSuggestions: () =>
    request<string[]>("/public/location-suggestions", { auth: false }),

  updateDescriptionRules: (
    id: string,
    body: {
      title: string;
      description?: string;
      fieldValues?: Record<string, string | boolean | number | null>;
    }
  ) =>
    request<SerializedBoat>(`/boats/${id}/description-rules`, {
      method: "PUT",
      body,
    }),

  updatePricing: (
    id: string,
    body: {
      pricing: { listingModelKey: string; price: number; currency?: string }[];
      bookingFields?: Record<string, string | boolean | number | null>;
      contactForFuelCost?: boolean;
    }
  ) => request<SerializedBoat>(`/boats/${id}/pricing`, { method: "PUT", body }),

  submit: (id: string) => request<SerializedBoat>(`/boats/${id}/submit`, { method: "POST" }),

  updateApprovalType: (id: string, approvalType: "INSTANT" | "MANUAL") =>
    request<SerializedBoat>(`/boats/${id}/approval-type`, {
      method: "PATCH",
      body: { approvalType },
    }),

  deleteBoat: (id: string) =>
    request<{ deleted: string }>(`/boats/${id}`, { method: "DELETE" }),

  // ---- Photos ----
  photoUploadUrl: (id: string, fileName: string) =>
    request<UploadUrlResponse>(`/boats/${id}/photos/upload-url`, {
      method: "POST",
      body: { fileName },
    }),
  registerPhoto: (
    id: string,
    body: { storagePath: string; altText?: string | null; isCover?: boolean }
  ) => request(`/boats/${id}/photos`, { method: "POST", body }),
  setCover: (id: string, photoId: string) =>
    request(`/boats/${id}/photos/cover`, { method: "PATCH", body: { photoId } }),
  reorderPhotos: (id: string, photoIds: string[]) =>
    request(`/boats/${id}/photos/reorder`, {
      method: "PATCH",
      body: { order: photoIds.map((photoId, sortOrder) => ({ id: photoId, sortOrder })) },
    }),
  deletePhoto: (id: string, photoId: string) =>
    request(`/boats/${id}/photos/${photoId}`, { method: "DELETE" }),

  // ---- Documents ----
  documentUploadUrl: (id: string, documentTypeKey: string, fileName: string) =>
    request<UploadUrlResponse>(`/boats/${id}/documents/upload-url`, {
      method: "POST",
      body: { documentTypeKey, fileName },
    }),
  registerDocument: (
    id: string,
    body: { documentTypeKey: string; storagePath: string }
  ) => request(`/boats/${id}/documents`, { method: "POST", body }),
  deleteDocument: (id: string, documentId: string) =>
    request(`/boats/${id}/documents/${documentId}`, { method: "DELETE" }),

  // ---- Profile ----
  getProfile: () => request<{ profile: import("@ahoy/shared").OwnerProfileDTO | null }>("/profile/me"),
  updateProfile: (body: import("@ahoy/shared").ProfileSetupInput) =>
    request<{ profile: import("@ahoy/shared").OwnerProfileDTO }>("/profile/me", {
      method: "PATCH",
      body,
    }),
  // Google Calendar invitations: the switch and the address they go to.
  getCalendarSettings: () => request<import("@ahoy/shared").CalendarSettingsDTO>("/profile/me/calendar"),
  setCalendarEnabled: (enabled: boolean) =>
    request<import("@ahoy/shared").CalendarSettingsDTO>("/profile/me/calendar", { method: "PATCH", body: { enabled } }),
  startCalendarEmail: (email: string) =>
    request<import("@ahoy/shared").SignupCodeDTO>("/profile/me/calendar/email", { method: "POST", body: { email } }),
  verifyCalendarEmail: (ticket: string, code: string) =>
    request<import("@ahoy/shared").CalendarSettingsDTO>("/profile/me/calendar/email/verify", { method: "POST", body: { ticket, code } }),
  clearCalendarEmail: () => request<import("@ahoy/shared").CalendarSettingsDTO>("/profile/me/calendar/email", { method: "DELETE" }),
  /** Misafirlerin tekne sayfasında okuduğu metin ve cevaplar; yalnız gönderilen alan değişir. */
  updateStory: (body: import("@ahoy/shared").CaptainStoryInput) =>
    request<{ profile: import("@ahoy/shared").OwnerProfileDTO }>("/profile/me/story", { method: "PATCH", body }),
  profileAvatarUploadUrl: (fileName: string) =>
    request<UploadUrlResponse & { publicUrl: string }>("/profile/me/avatar/upload-url", {
      method: "POST",
      body: { fileName },
    }),

  // ---- Boat plan ----
  boatPlanUploadUrl: (id: string, fileName: string) =>
    request<UploadUrlResponse>(`/boats/${id}/boat-plan/upload-url`, {
      method: "POST",
      body: { fileName },
    }),
  registerBoatPlan: (id: string, body: { storagePath: string }) =>
    request<SerializedBoat>(`/boats/${id}/boat-plan`, { method: "POST", body }),
  deleteBoatPlan: (id: string) =>
    request<SerializedBoat>(`/boats/${id}/boat-plan`, { method: "DELETE" }),

  // ---- Messaging ----
  listConversations: () =>
    request<{ items: import("@ahoy/shared").ConversationDTO[] }>("/conversations"),
  getConversation: (id: string) =>
    request<{ conversation: import("@ahoy/shared").ConversationDetailDTO }>(
      `/conversations/${id}`
    ),
  getMessages: (id: string, cursor?: string) => {
    const qs = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
    return request<{ items: import("@ahoy/shared").MessageDTO[]; nextCursor: string | null }>(
      `/conversations/${id}/messages${qs}`
    );
  },
  sendMessage: (id: string, body: string) =>
    request<{ message: import("@ahoy/shared").MessageDTO }>(
      `/conversations/${id}/messages`,
      { method: "POST", body: { body } }
    ),

  // ---- Guest messaging (booking-based) ----
  listGuestConversations: () =>
    request<{ conversations: import("@ahoy/shared").CaptainGuestConversationDTO[] }>(
      "/guest-conversations"
    ),
  /** "Yeni bir şey var mı?": mesajlar sayfası birkaç saniyede bir sorar, yalnızca değişince yeniden yükler. */
  guestInboxPulse: () =>
    request<import("@ahoy/shared").GuestInboxPulse>("/guest-conversations/pulse"),
  guestUnreadCount: () =>
    request<{ count: number }>("/guest-conversations/unread-count"),
  getGuestConversation: (id: string) =>
    request<{ conversation: import("@ahoy/shared").CaptainGuestConversationDTO }>(
      `/guest-conversations/${id}`
    ),
  getGuestMessages: (id: string) =>
    request<{ messages: import("@ahoy/shared").GuestMessageDTO[] }>(
      `/guest-conversations/${id}/messages`
    ),
  sendGuestMessage: (id: string, content: string) =>
    request<{ message: import("@ahoy/shared").GuestMessageDTO }>(
      `/guest-conversations/${id}/messages`,
      { method: "POST", body: { content } }
    ),
  reportGuestConversation: (id: string, reason: import("@ahoy/shared").ConversationReportReason) =>
    request<null>(`/guest-conversations/${id}/report`, { method: "POST", body: { reason } }),
  blockGuestConversation: (id: string) =>
    request<null>(`/guest-conversations/${id}/block`, { method: "POST" }),
  unblockGuestConversation: (id: string) =>
    request<null>(`/guest-conversations/${id}/block`, { method: "DELETE" }),

  // ---- Payments (booking earnings) ----
  listPayments: (query: import("@ahoy/shared").BookingPaymentListQuery = {}) => {
    const params = new URLSearchParams();
    if (query.status) params.set("status", query.status);
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    const qs = params.toString();
    return request<import("@ahoy/shared").BookingPaymentListResponse>(
      `/payments${qs ? `?${qs}` : ""}`
    );
  },
  getPayment: (id: string) =>
    request<{ payment: import("@ahoy/shared").BookingPaymentDTO }>(
      `/payments/${id}`
    ),

  // ---- Experiences ----
  myExperiences: () =>
    request<{ items: import("@ahoy/shared").ExperienceListItemDTO[] }>(
      "/experiences/mine"
    ),
  createExperience: () =>
    request<import("@ahoy/shared").ExperienceDTO>("/experiences", { method: "POST" }),
  getExperience: (id: string) =>
    request<import("@ahoy/shared").ExperienceDTO>(`/experiences/${id}`),
  updateExperienceStep: (
    id: string,
    step: import("@ahoy/shared").ExperienceStep,
    body: unknown
  ) =>
    request<import("@ahoy/shared").ExperienceDTO>(`/experiences/${id}/steps/${step}`, {
      method: "PUT",
      body,
    }),
  submitExperience: (id: string) =>
    request<import("@ahoy/shared").ExperienceDTO>(`/experiences/${id}/submit`, {
      method: "POST",
    }),
  toggleExperienceStatus: (id: string, status: "ACTIVE" | "PAUSED") =>
    request<import("@ahoy/shared").ExperienceDTO>(`/experiences/${id}/status`, {
      method: "PATCH",
      body: { status },
    }),
  deleteExperience: (id: string) =>
    request<{ deleted: string }>(`/experiences/${id}`, { method: "DELETE" }),
  experiencePhotoUploadUrl: (id: string, fileName: string) =>
    request<UploadUrlResponse>(`/experiences/${id}/photos/upload-url`, {
      method: "POST",
      body: { fileName },
    }),
  registerExperiencePhoto: (
    id: string,
    body: { storagePath: string; asCover?: boolean }
  ) =>
    request<import("@ahoy/shared").ExperienceDTO>(`/experiences/${id}/photos`, {
      method: "POST",
      body,
    }),
  deleteExperiencePhoto: (id: string, url: string) =>
    request<import("@ahoy/shared").ExperienceDTO>(`/experiences/${id}/photos`, {
      method: "DELETE",
      body: { url },
    }),
  addExperienceCustomerInfoField: (
    id: string,
    body: {
      label: string;
      fieldType: import("@ahoy/shared").CustomerInfoFieldType;
      required?: boolean;
      helpText?: string | null;
      options?: string[];
    }
  ) =>
    request<{ items: import("@ahoy/shared").ExperienceCustomerInfoFieldDTO[] }>(
      `/experiences/${id}/customer-info-fields`,
      { method: "POST", body }
    ),
  removeExperienceCustomerInfoField: (id: string, fieldId: string) =>
    request<{ items: import("@ahoy/shared").ExperienceCustomerInfoFieldDTO[] }>(
      `/experiences/${id}/customer-info-fields/${fieldId}`,
      { method: "DELETE" }
    ),
  addExperienceSeasonalPricingRule: (
    id: string,
    body: { label?: string; startDate: string; endDate: string; price: number }
  ) =>
    request<{ items: import("@ahoy/shared").ExperienceSeasonalPricingRuleDTO[] }>(
      `/experiences/${id}/seasonal-pricing`,
      { method: "POST", body }
    ),
  removeExperienceSeasonalPricingRule: (id: string, ruleId: string) =>
    request<{ items: import("@ahoy/shared").ExperienceSeasonalPricingRuleDTO[] }>(
      `/experiences/${id}/seasonal-pricing/${ruleId}`,
      { method: "DELETE" }
    ),

  // ---- Booking calendar ----
  getAvailability: (
    boatId: string,
    model: string,
    rangeStart: string,
    rangeEnd: string
  ) =>
    request<import("@ahoy/shared").AvailabilityMap>(
      `/boats/${boatId}/calendar/availability?model=${encodeURIComponent(model)}&rangeStart=${rangeStart}&rangeEnd=${rangeEnd}`,
      { auth: false }
    ),

  listBlocks: (boatId: string) =>
    request<import("@ahoy/shared").BlockResponseDTO[]>(
      `/boats/${boatId}/calendar/blocks`
    ),

  createBlock: (boatId: string, body: import("@ahoy/shared").CreateBlockRequestDTO) =>
    request<import("@ahoy/shared").BlockResponseDTO>(
      `/boats/${boatId}/calendar/blocks`,
      { method: "POST", body }
    ),

  updateBlock: (id: string, body: import("@ahoy/shared").UpdateBlockRequestDTO) =>
    request<import("@ahoy/shared").BlockResponseDTO>(
      `/calendar/blocks/${id}`,
      { method: "PATCH", body }
    ),

  deleteBlock: (id: string) =>
    request<void>(`/calendar/blocks/${id}`, { method: "DELETE" }),

  updateCalendarPrice: (
    boatId: string,
    body: { listingModelKey: string; price: number; currency: string }
  ) =>
    request<void>(`/boats/${boatId}/calendar/pricing`, { method: "PATCH", body }),

  /** Standart fiyattan farklı günler. */
  listDayPrices: (boatId: string) =>
    request<import("@ahoy/shared").DayPriceDTO[]>(`/boats/${boatId}/calendar/day-prices`),

  setDayPrices: (boatId: string, body: import("@ahoy/shared").SetDayPriceInput) =>
    request<import("@ahoy/shared").DayPriceDTO[]>(`/boats/${boatId}/calendar/day-prices`, { method: "PUT", body }),

  clearDayPrices: (boatId: string, body: import("@ahoy/shared").ClearDayPriceInput) =>
    request<void>(`/boats/${boatId}/calendar/day-prices/clear`, { method: "POST", body }),

  listMockReservations: (boatId: string) =>
    request<import("@ahoy/shared").MockReservationDTO[]>(
      `/boats/${boatId}/calendar/mock-reservations`
    ),

  createMockReservation: (
    boatId: string,
    body: { model: import("@ahoy/shared").BookingModel; startDate: string; endDate: string; guestName?: string; note?: string }
  ) =>
    request<import("@ahoy/shared").MockReservationDTO>(
      `/boats/${boatId}/calendar/mock-reservations`,
      { method: "POST", body }
    ),

  deleteMockReservation: (id: string) =>
    request<void>(`/calendar/mock-reservations/${id}`, { method: "DELETE" }),

  // ---- Boat brands ----
  listBoatBrands: (boatTypeKey: string) => {
    const category = boatTypeToBrandCategory(boatTypeKey);
    const qs = category ? `?category=${encodeURIComponent(category)}` : "";
    return request<{ items: import("@ahoy/shared").BoatBrandDTO[] }>(
      `/boat-brands${qs}`
    );
  },
  listAllBoatBrands: () =>
    request<{ items: import("@ahoy/shared").BoatBrandDTO[] }>("/boat-brands"),
  listBoatModels: (brandId: string) =>
    request<{ items: import("@ahoy/shared").BoatModelDTO[] }>(
      `/boat-brands/${brandId}/models`
    ),
  createBrandModelRequest: (
    body: import("@ahoy/shared").CreateBrandModelRequestInput
  ) =>
    request<import("@ahoy/shared").BrandModelRequestDTO>("/brand-model-requests", {
      method: "POST",
      body,
    }),

  // ---- Discounts (admin-guarded) ----
  listDiscounts: (query: import("@ahoy/shared").DiscountListQuery = {}) => {
    const params = new URLSearchParams();
    if (query.target) params.set("target", query.target);
    if (query.isActive !== undefined) params.set("isActive", String(query.isActive));
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    const qs = params.toString();
    return request<import("@ahoy/shared").DiscountListResponse>(
      `/admin/discounts${qs ? `?${qs}` : ""}`
    );
  },
  createDiscount: (body: import("@ahoy/shared").CreateDiscountInput) =>
    request<{ discount: import("@ahoy/shared").DiscountDTO }>("/admin/discounts", {
      method: "POST",
      body,
    }),
  updateDiscount: (
    id: string,
    body: import("@ahoy/shared").UpdateDiscountInput
  ) =>
    request<{ discount: import("@ahoy/shared").DiscountDTO }>(`/admin/discounts/${id}`, {
      method: "PATCH",
      body,
    }),
  toggleDiscount: (id: string) =>
    request<{ discount: import("@ahoy/shared").DiscountDTO }>(
      `/admin/discounts/${id}/toggle`,
      { method: "PATCH" }
    ),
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

  // ---- Bookings (guest requests → captain approves) ----
  createBooking: (body: import("@ahoy/shared").CreateBookingInput) =>
    request<{ booking: import("@ahoy/shared").BookingDTO }>("/bookings", {
      method: "POST",
      body,
      auth: false,
    }),
  getBoatAvailability: (boatId: string) =>
    request<{ blockedRanges: import("@ahoy/shared").BookingBlockedRange[] }>(
      `/bookings/boat/${boatId}/availability`,
      { auth: false }
    ),
  listCaptainBookings: (query: import("@ahoy/shared").BookingListQuery = {}) => {
    const params = new URLSearchParams();
    if (query.status) params.set("status", query.status);
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));
    const qs = params.toString();
    return request<import("@ahoy/shared").CaptainBookingListResponse>(
      `/bookings/captain${qs ? `?${qs}` : ""}`
    );
  },
  /** Misafirin gördüğü tutarla aynıysa kesinleşir, farklıysa misafire sorulur. */
  approveBooking: (id: string, totalPrice: number) =>
    request<{ booking: import("@ahoy/shared").CaptainBookingDTO }>(
      `/bookings/${id}/approve`,
      { method: "PATCH", body: { totalPrice } }
    ),
  rejectBooking: (id: string, rejectionNote?: string | null) =>
    request<{ booking: import("@ahoy/shared").CaptainBookingDTO }>(
      `/bookings/${id}/reject`,
      { method: "PATCH", body: { rejectionNote } }
    ),
  reviewBooking: (id: string, body: { rating: number; comment: string | null }) =>
    request<{ ok: true }>(`/bookings/${id}/review`, { method: "POST", body }),

  // ---- Calendar / availability ----
  getCalendarAvailability: (
    boatId: string,
    query: { rangeStart: string; rangeEnd: string; model: string }
  ) => {
    const params = new URLSearchParams(query);
    return request<import("@ahoy/shared").AvailabilityMap>(
      `/boats/${boatId}/calendar/availability?${params.toString()}`,
      { auth: false }
    );
  },
  listCalendarBlocks: (boatId: string) =>
    request<{ blocks: import("@ahoy/shared").CalendarBlockDTO[] }>(
      `/boats/${boatId}/calendar/blocks`
    ),
  createCalendarBlock: (
    boatId: string,
    body: Omit<import("@ahoy/shared").CreateBlockInput, "boatId">
  ) =>
    request<{ block: import("@ahoy/shared").CalendarBlockDTO }>(
      `/boats/${boatId}/calendar/blocks`,
      { method: "POST", body }
    ),
  deleteCalendarBlock: (blockId: string) =>
    request<void>(`/calendar/blocks/${blockId}`, { method: "DELETE" }),
  setCalendarPriceOverride: (
    boatId: string,
    body: Omit<import("@ahoy/shared").SetPriceOverrideInput, "boatId">
  ) =>
    request<{ override: import("@ahoy/shared").PriceOverride }>(
      `/boats/${boatId}/calendar/price-override`,
      { method: "POST", body }
    ),
};

const EXTENSION_CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  heic: "image/heic",
  heif: "image/heif",
};

/**
 * Some browser/OS combinations leave `File.type` empty for certain
 * extensions (most commonly .jpg on Windows when the file association's
 * content type is missing), which made those uploads fail while formats
 * like .png — reliably detected — kept working. Fall back to a
 * extension-based guess only when the browser didn't supply one.
 */
function resolveContentType(file: File): string | undefined {
  if (file.type) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase();
  return ext ? EXTENSION_CONTENT_TYPES[ext] : undefined;
}

/**
 * Two-step upload: ask the API for a signed URL, then push the binary straight
 * to Supabase Storage using the returned token.
 */
export async function uploadToStorage(
  upload: UploadUrlResponse,
  file: File
): Promise<void> {
  const { error } = await supabase.storage
    .from(upload.bucket)
    .uploadToSignedUrl(upload.path, upload.token, file, {
      contentType: resolveContentType(file),
    });
  if (error) throw new ApiError(500, `Storage upload failed: ${error.message}`);
}
