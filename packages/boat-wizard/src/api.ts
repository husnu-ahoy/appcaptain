import type {
  BoatBrandDTO,
  BoatModelDTO,
  BrandModelRequestDTO,
  CabinConfigurationInput,
  CreateBrandModelRequestInput,
  EngineType,
  IstanbulProfilePatch,
  ListingTextDTO,
  OnboardingStep,
  ValidationFieldError,
} from "@ahoy/shared";
import type { PublicDestination } from "@ahoy/ui";
import type {
  OnboardingConfig,
  ResolvedOnboardingConfig,
  SerializedBoat,
  UploadUrlResponse,
} from "./types";

/**
 * The boat wizard is shared by the captain panel (a captain lists their own
 * boat) and the admin panel (the Ahoy team lists a boat for a captain). The
 * screens are the same; only the API calls differ: different paths and a
 * different session. Each app hands its implementation to
 * `configureBoatWizardApi()` once, before the wizard renders.
 */

export class ApiError extends Error {
  status: number;
  code?: string;
  fields?: ValidationFieldError[];
  details?: unknown;
  constructor(
    status: number,
    message: string,
    opts?: { code?: string; fields?: ValidationFieldError[]; details?: unknown }
  ) {
    super(message);
    this.status = status;
    this.code = opts?.code;
    this.fields = opts?.fields;
    this.details = opts?.details;
  }
}

type FieldValues = Record<string, string | boolean | number | null>;

export interface BoatWizardApi {
  getConfig(listingModelKeys?: string[]): Promise<OnboardingConfig | ResolvedOnboardingConfig>;
  getBoat(id: string): Promise<SerializedBoat>;
  updateListingModel(
    id: string,
    body: { listingModelKeys: string[]; approvalType: "INSTANT" | "MANUAL" }
  ): Promise<SerializedBoat>;
  patchBoatDraft(
    id: string,
    body: { step: OnboardingStep; data: Record<string, unknown> }
  ): Promise<SerializedBoat>;
  updateBoatTypeFeatures(
    id: string,
    body: {
      boatTypeKey: string;
      features: { key: string; value?: string | null }[];
      noCrewMembers?: boolean;
      engineType?: EngineType | null;
      cabinConfigurations?: CabinConfigurationInput[];
    }
  ): Promise<SerializedBoat>;
  updateAmenities(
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
  ): Promise<SerializedBoat>;
  updateLocation(
    id: string,
    body: { features: { key: string; value?: string | null }[] }
  ): Promise<SerializedBoat>;
  /** "Anında rezervasyon" switch of the Istanbul flow (the listing-model step sets it elsewhere). */
  updateApprovalType(id: string, approvalType: "INSTANT" | "MANUAL"): Promise<SerializedBoat>;
  /** Istanbul boats: saves the sections sent (port, schedule, conditions, menus, payment …). */
  updateIstanbulProfile(id: string, body: IstanbulProfilePatch): Promise<SerializedBoat>;
  /** Başlık ve açıklamayı yapay zekâ yazar (kaydetmez; metni döner). */
  writeListingText(id: string): Promise<ListingTextDTO>;
  /** Marina/city names already typed by captains, for the location search. */
  getLocationSuggestions(): Promise<string[]>;
  /** The site's popular locations, offered first in the location search. */
  getPublicDestinations(): Promise<{ items: PublicDestination[] }>;
  updateDescriptionRules(
    id: string,
    body: { title: string; description?: string; fieldValues?: FieldValues }
  ): Promise<SerializedBoat>;
  updatePricing(
    id: string,
    body: {
      pricing: { listingModelKey: string; price: number; currency?: string }[];
      bookingFields?: FieldValues;
      contactForFuelCost?: boolean;
    }
  ): Promise<SerializedBoat>;
  submit(id: string): Promise<SerializedBoat>;

  photoUploadUrl(id: string, fileName: string): Promise<UploadUrlResponse>;
  registerPhoto(
    id: string,
    body: { storagePath: string; altText?: string | null; isCover?: boolean }
  ): Promise<unknown>;
  setCover(id: string, photoId: string): Promise<unknown>;
  /** Fotoğrafların yeni sırası; sıra 0’dan başlar. */
  reorderPhotos(id: string, photoIds: string[]): Promise<unknown>;
  deletePhoto(id: string, photoId: string): Promise<unknown>;

  boatPlanUploadUrl(id: string, fileName: string): Promise<UploadUrlResponse>;
  registerBoatPlan(id: string, body: { storagePath: string }): Promise<SerializedBoat>;
  deleteBoatPlan(id: string): Promise<SerializedBoat>;

  documentUploadUrl(id: string, documentTypeKey: string, fileName: string): Promise<UploadUrlResponse>;
  registerDocument(id: string, body: { documentTypeKey: string; storagePath: string }): Promise<unknown>;
  deleteDocument(id: string, documentId: string): Promise<unknown>;

  listAllBoatBrands(): Promise<{ items: BoatBrandDTO[] }>;
  listBoatModels(brandId: string): Promise<{ items: BoatModelDTO[] }>;
  createBrandModelRequest(body: CreateBrandModelRequestInput): Promise<BrandModelRequestDTO>;

  /** Pushes the file to the signed upload URL the API minted (step 2 of an upload). */
  uploadToStorage(upload: UploadUrlResponse, file: File): Promise<void>;
}

let configured: BoatWizardApi | null = null;

/** Called once by the host app (captain or admin) before the wizard renders. */
export function configureBoatWizardApi(impl: BoatWizardApi): void {
  configured = impl;
}

function current(): BoatWizardApi {
  if (!configured) {
    throw new Error("Boat wizard API is not configured: call configureBoatWizardApi() first");
  }
  return configured;
}

/** The configured implementation; wizard code calls `api.updatePricing(...)` etc. */
export const api: BoatWizardApi = new Proxy({} as BoatWizardApi, {
  get(_target, key) {
    const impl = current();
    const value = impl[key as keyof BoatWizardApi];
    return typeof value === "function" ? value.bind(impl) : value;
  },
});

export function uploadToStorage(upload: UploadUrlResponse, file: File): Promise<void> {
  return current().uploadToStorage(upload, file);
}

const EXTENSION_CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  heic: "image/heic",
  heif: "image/heif",
  pdf: "application/pdf",
};

/**
 * Some browser/OS combinations leave `File.type` empty (most often .jpg on
 * Windows); the storage buckets only accept known types, so fall back to a
 * guess from the extension.
 */
export function resolveContentType(file: File): string {
  if (file.type) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase();
  return (ext && EXTENSION_CONTENT_TYPES[ext]) || "application/octet-stream";
}

/**
 * Uploads straight to a Supabase Storage signed upload URL with a plain PUT:
 * the token in the URL is the authorization ("upload without further
 * authentication"), so no Supabase client or key is needed in the browser.
 * Same request as supabase-js `uploadToSignedUrl` with a raw body.
 */
export async function uploadWithSignedUrl(upload: UploadUrlResponse, file: File): Promise<void> {
  let res: Response;
  try {
    res = await fetch(upload.signedUrl, {
      method: "PUT",
      headers: {
        "content-type": resolveContentType(file),
        "cache-control": "max-age=3600",
        "x-upsert": "false",
      },
      body: file,
    });
  } catch {
    throw new ApiError(0, "Dosya yüklenemedi: bağlantı kurulamadı.");
  }
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { message?: unknown; error?: unknown } | null;
    const detail = typeof data?.message === "string" ? data.message : typeof data?.error === "string" ? data.error : "";
    throw new ApiError(res.status, `Dosya yüklenemedi${detail ? `: ${detail}` : ""}`);
  }
}
