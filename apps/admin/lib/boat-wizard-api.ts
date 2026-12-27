import { ApiError, uploadWithSignedUrl, type BoatWizardApi } from "@ahoy/boat-wizard/api";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const V1 = `${BASE}/api/v1`;

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; anonymous?: boolean } = {}
): Promise<T> {
  const { method = "GET", body, anonymous = false } = options;
  const res = await fetch(`${V1}${path}`, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    // The admin session cookie; /public routes allow any origin but no credentials (see app.ts CORS).
    credentials: anonymous ? "omit" : "include",
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    if (res.status === 401) {
      throw new ApiError(401, "Admin oturumunun süresi doldu. Lütfen tekrar giriş yap.", { code: "SESSION_EXPIRED" });
    }
    throw new ApiError(res.status, (data && (data.message || data.error)) || `İstek başarısız (${res.status})`, {
      code: data?.code,
      fields: Array.isArray(data?.fields) ? data.fields : undefined,
      details: data?.details,
    });
  }
  return data as T;
}

/**
 * The boat wizard's API for the Ahoy team: the same step routes the captain
 * panel calls, mounted under /admin/onboarding and opened by the admin session.
 * `captainId` is the boat's owner ("Markam listede yok" requests are filed
 * under them).
 */
export function adminBoatWizardApi(captainId: string): BoatWizardApi {
  const boat = (id: string) => `/admin/onboarding/boats/${id}`;
  return {
    getConfig: (listingModelKeys) => {
      const qs =
        listingModelKeys && listingModelKeys.length > 0
          ? `?listingModelKeys=${encodeURIComponent(listingModelKeys.join(","))}`
          : "";
      // Public lookup data, same as the captain panel reads.
      return request(`/onboarding/config${qs}`);
    },
    getBoat: (id) => request(boat(id)),
    updateListingModel: (id, body) => request(`${boat(id)}/listing-model`, { method: "PUT", body }),
    patchBoatDraft: (id, body) => request(`${boat(id)}/draft`, { method: "PATCH", body }),
    updateBoatTypeFeatures: (id, body) => request(`${boat(id)}/boat-type-features`, { method: "PUT", body }),
    updateAmenities: (id, body) => request(`${boat(id)}/amenities`, { method: "PUT", body }),
    updateLocation: (id, body) => request(`${boat(id)}/location`, { method: "PUT", body }),
    updateApprovalType: (id, approvalType) =>
      request(`${boat(id)}/approval-type`, { method: "PATCH", body: { approvalType } }),
    updateIstanbulProfile: (id, body) => request(`${boat(id)}/istanbul-profile`, { method: "PUT", body }),
    writeListingText: (id) => request(`${boat(id)}/listing-text`, { method: "POST", body: {} }),
    getLocationSuggestions: () => request("/public/location-suggestions", { anonymous: true }),
    getPublicDestinations: () => request("/public/destinations", { anonymous: true }),
    updateDescriptionRules: (id, body) => request(`${boat(id)}/description-rules`, { method: "PUT", body }),
    updatePricing: (id, body) => request(`${boat(id)}/pricing`, { method: "PUT", body }),
    // The admin finish panel publishes or queues explicitly; this is the plain "send to review".
    submit: (id) => request(`${boat(id)}/finish`, { method: "POST", body: { publish: false } }),

    photoUploadUrl: (id, fileName) => request(`${boat(id)}/photos/upload-url`, { method: "POST", body: { fileName } }),
    registerPhoto: (id, body) => request(`${boat(id)}/photos`, { method: "POST", body }),
    setCover: (id, photoId) => request(`${boat(id)}/photos/cover`, { method: "PATCH", body: { photoId } }),
    reorderPhotos: (id, photoIds) =>
      request(`${boat(id)}/photos/reorder`, {
        method: "PATCH",
        body: { order: photoIds.map((photoId, sortOrder) => ({ id: photoId, sortOrder })) },
      }),
    deletePhoto: (id, photoId) => request(`${boat(id)}/photos/${photoId}`, { method: "DELETE" }),

    boatPlanUploadUrl: (id, fileName) => request(`${boat(id)}/boat-plan/upload-url`, { method: "POST", body: { fileName } }),
    registerBoatPlan: (id, body) => request(`${boat(id)}/boat-plan`, { method: "POST", body }),
    deleteBoatPlan: (id) => request(`${boat(id)}/boat-plan`, { method: "DELETE" }),

    documentUploadUrl: (id, documentTypeKey, fileName) =>
      request(`${boat(id)}/documents/upload-url`, { method: "POST", body: { documentTypeKey, fileName } }),
    registerDocument: (id, body) => request(`${boat(id)}/documents`, { method: "POST", body }),
    deleteDocument: (id, documentId) => request(`${boat(id)}/documents/${documentId}`, { method: "DELETE" }),

    listAllBoatBrands: () => request("/admin/onboarding/boat-brands"),
    listBoatModels: (brandId) => request(`/admin/onboarding/boat-brands/${brandId}/models`),
    createBrandModelRequest: (body) =>
      request(`/admin/onboarding/captains/${captainId}/brand-model-requests`, { method: "POST", body }),

    // Straight to Supabase Storage with the signed URL the API minted: no key in the admin app.
    uploadToStorage: uploadWithSignedUrl,
  };
}

/** End of the admin wizard: publish now, or queue for moderation like a captain's submission. */
export function finishBoat(boatId: string, publish: boolean) {
  return request<import("@ahoy/boat-wizard").SerializedBoat>(`/admin/onboarding/boats/${boatId}/finish`, {
    method: "POST",
    body: { publish },
  });
}
