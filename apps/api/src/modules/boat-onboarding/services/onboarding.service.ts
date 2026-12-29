// @ts-nocheck — Zod output types are widened under Vercel's TS 5.9 project check.
import { randomUUID } from "node:crypto";
import { boatRepository, onboardingLookupRepository, prisma } from "@ahoy/database";
import { sendModeratorNewListingEmail } from "../../../lib/email.js";
import {
  assertOwnedStoragePath,
  boatFolder,
  boatPlanFolder,
  documentFolder,
  isOwnedStoragePath,
} from "../storage-paths.js";
import type { LookupModel } from "@ahoy/database";
import {
  ApprovalType,
  BoatStatus,
  OnboardingStep,
  buildAmenitiesSchema,
  buildBoatTypeFeaturesSchema,
  buildDescriptionRulesSchema,
  buildLocationSchema,
  buildPricingSchema,
  computeProgress,
  getRequiredAmenityKeys,
  getRequiredDescriptionFieldKeys,
  getRequiredFeatureKeysForStep,
  getRequiredLocationKeys,
  getRequiredPricingFieldKeys,
  sanitizeFeatureWrites,
  type AmenitiesInput,
  type BoatDraftPatchInput,
  type BoatTypeFeaturesInput,
  type DescriptionRulesInput,
  type ExtraInput,
  type ListingModelInput,
  type LocationInput,
  type PricingInput,
  type StructuredRulesMap,
  draftAmenitiesSchema,
  draftBoatTypeFeaturesSchema,
  draftDescriptionRulesSchema,
  draftListingModelSchema,
  draftLocationSchema,
  draftPricingSchema,
  BOAT_MARKET_KEY,
  SAMPLE_LISTING_KEY,
  ISTANBUL_LISTING_MODEL_KEY,
  ISTANBUL_MIN_DURATION_RULE_KEY,
  ISTANBUL_MIN_PHOTOS,
  ISTANBUL_PROFILE_KEY,
  ISTANBUL_PROFILE_OWNED_RULE_KEYS,
  ISTANBUL_SERVICES_RULE_KEY,
  istanbulServicesText,
  getIstanbulHarbour,
  nearestIstanbulHarbour,
  type BoatStartLocation,
  isIstanbulBoat,
  ISTANBUL_SKIPPED_FEATURE_KEYS,
  missingIstanbulSections,
  readIstanbulProfile,
  serializeIstanbulProfile,
  type BoatMarket,
  type IstanbulProfile,
  type IstanbulProfilePatch,
  ISTANBUL_CANCELLATION_RULE_KEY,
  ISTANBUL_DEPOSIT_RULE_KEY,
} from "@ahoy/shared";
import { badRequest, conflict, notFound } from "../../../lib/errors.js";
import { assertListingTextClean } from "../../../lib/publish-gate.js";
import { storageFileName } from "../../../lib/sanitize.js";
import { assertUploadedFile } from "../../../lib/upload-check.js";
import { saveAsWebp } from "../../../lib/webp.js";
import { parseDetailed } from "../../../lib/validate.js";
import {
  DOCUMENTS_BUCKET,
  PHOTOS_BUCKET,
  getSupabaseAdmin,
  publicUrl,
  storageUnavailable,
} from "../../../lib/supabase.js";

/* ----------------------------- Helpers ----------------------------- */

/**
 * Rule keys that decide how the system treats a boat (sample listing, market,
 * İstanbul profile). They have their own endpoints; the free-form "house rules"
 * and price fields of the wizard must not set them.
 */
const SYSTEM_RULE_KEYS = [SAMPLE_LISTING_KEY, BOAT_MARKET_KEY, ISTANBUL_PROFILE_KEY];

function withoutSystemRules(rules: StructuredRulesMap): StructuredRulesMap {
  return Object.fromEntries(Object.entries(rules).filter(([key]) => !SYSTEM_RULE_KEYS.includes(key)));
}

async function assertKeysExist(model: LookupModel, keys: string[]) {
  if (keys.length === 0) return;
  const unique = [...new Set(keys)];
  const found = await onboardingLookupRepository.countByKeys(model, unique);
  if (found !== unique.length) {
    throw badRequest(`Unknown ${model} key(s) supplied`);
  }
}

/** Marks a step complete and recomputes progress (business rule in shared). */
async function applyStepProgress(boatId: string, step: OnboardingStep) {
  const completed = await boatRepository.getCompletedSteps(boatId);
  await boatRepository.updateProgress(boatId, computeProgress(completed, step));
}

export async function getBoatState(boatId: string) {
  const boat = await boatRepository.getState(boatId);
  if (!boat) throw notFound("Boat not found");
  return boat;
}

async function listingModelKeysForBoat(boatId: string): Promise<string[]> {
  const keys = await boatRepository.getListingModelKeys(boatId);
  const boat = await boatRepository.getOwnership(boatId);
  if (!boat) throw notFound("Boat not found");
  return keys;
}

export async function buildBoatTypeFeaturesSchemaForBoat(boatId: string) {
  const modelKeys = await listingModelKeysForBoat(boatId);
  if (modelKeys.length === 0) return buildBoatTypeFeaturesSchema([]);
  const fields = await onboardingLookupRepository.getAllFields();
  let required = getRequiredFeatureKeysForStep(fields, modelKeys);
  // İstanbul ilanı fiyata dahil mürettebat sayısını ve kabin ayrıntılarını sormaz.
  const row = await prisma.boat.findUnique({ where: { id: boatId }, select: { structuredRules: true } });
  if (isIstanbulBoat(row?.structuredRules as Record<string, unknown> | null)) {
    required = required.filter((key) => !ISTANBUL_SKIPPED_FEATURE_KEYS.includes(key));
  }
  return buildBoatTypeFeaturesSchema(required);
}

export async function buildAmenitiesSchemaForBoat(boatId: string) {
  const modelKeys = await listingModelKeysForBoat(boatId);
  if (modelKeys.length === 0) return buildAmenitiesSchema([]);
  const fields = await onboardingLookupRepository.getAllFields();
  const required = getRequiredAmenityKeys(fields, modelKeys);
  return buildAmenitiesSchema(required);
}

export async function buildLocationSchemaForBoat(boatId: string) {
  const modelKeys = await listingModelKeysForBoat(boatId);
  if (modelKeys.length === 0) return buildLocationSchema([]);
  const fields = await onboardingLookupRepository.getAllFields();
  const required = getRequiredLocationKeys(fields, modelKeys);
  return buildLocationSchema(required);
}

export async function buildDescriptionRulesSchemaForBoat(boatId: string) {
  const modelKeys = await listingModelKeysForBoat(boatId);
  if (modelKeys.length === 0) return buildDescriptionRulesSchema(["listing_title"]);
  const fields = await onboardingLookupRepository.getAllFields();
  const required = getRequiredDescriptionFieldKeys(fields, modelKeys);
  // Pet policy selection is no longer required (removed from the Description step).
  return buildDescriptionRulesSchema(required, []);
}

export async function buildPricingSchemaForBoat(boatId: string) {
  const modelKeys = await listingModelKeysForBoat(boatId);
  if (modelKeys.length === 0) return buildPricingSchema([]);
  const fields = await onboardingLookupRepository.getAllFields();
  const required = getRequiredPricingFieldKeys(fields, modelKeys);
  // An Istanbul boat answers these on its own screens (see updateIstanbulProfile).
  const boat = await getBoatState(boatId);
  if (isIstanbulBoat(boat.structuredRules)) {
    return buildPricingSchema(required.filter((key) => !ISTANBUL_PROFILE_OWNED_RULE_KEYS.includes(key)));
  }
  return buildPricingSchema(required);
}

/* ------------------------------ Draft ------------------------------ */

/**
 * A new draft. `market` records the captain's first answer ("İstanbul" or "Ege ve
 * Akdeniz"); an Istanbul boat is hourly by definition, so its listing model is set
 * here and the wizard never asks for it.
 */
export async function createDraft(ownerId: string, market?: BoatMarket) {
  if (market === "istanbul") {
    await assertKeysExist("listingModelOption", [ISTANBUL_LISTING_MODEL_KEY]);
  }
  const boat = await boatRepository.createDraft(ownerId);
  if (!market) return boat;

  await boatRepository.mergeStructuredRules(boat.id, { [BOAT_MARKET_KEY]: market });
  if (market === "istanbul") {
    await boatRepository.replaceListingModels(boat.id, [ISTANBUL_LISTING_MODEL_KEY], ApprovalType.MANUAL);
    await applyStepProgress(boat.id, OnboardingStep.LISTING_MODEL);
  }
  return getBoatState(boat.id);
}

export function listOwnerBoats(ownerId: string) {
  return boatRepository.listByOwner(ownerId);
}

/* ----------------------- Step 1: Listing model --------------------- */

export async function updateListingModel(boatId: string, input: ListingModelInput) {
  await assertKeysExist("listingModelOption", input.listingModelKeys);
  await boatRepository.replaceListingModels(
    boatId,
    input.listingModelKeys,
    input.approvalType
  );
  await applyStepProgress(boatId, OnboardingStep.LISTING_MODEL);
  return getBoatState(boatId);
}

/* ----------------- Step 2: Boat type & features -------------------- */

export async function updateBoatTypeFeatures(
  boatId: string,
  input: BoatTypeFeaturesInput & { noCrewMembers?: boolean }
) {
  const sanitized = sanitizeFeatureWrites(input.features);
  await assertKeysExist("boatTypeOption", [input.boatTypeKey]);
  await assertKeysExist("featureDefinition", sanitized.map((f) => f.key));

  const features = [...sanitized];
  if (input.noCrewMembers) {
    const existing = features.find((f) => f.key === "number_of_crew_members");
    if (existing) existing.value = "0";
    else features.push({ key: "number_of_crew_members", value: "0" });
  }

  await boatRepository.setBoatTypeAndFeatures(boatId, input.boatTypeKey, features, {
    engineType: input.engineType ?? null,
    cabinConfigurations: input.cabinConfigurations,
  });
  await applyStepProgress(boatId, OnboardingStep.BOAT_TYPE_FEATURES);
  return getBoatState(boatId);
}

/* ----------------------- Step 3: Amenities ------------------------- */

export async function updateAmenities(boatId: string, input: AmenitiesInput) {
  const amenities = input.amenities.map((a) => ({
    amenityKey: a.amenityKey,
    isIncluded: a.isIncluded,
    isExtra: a.isExtra,
    extraPrice: a.extraPrice ?? null,
    currency: a.currency ?? null,
  }));
  await assertKeysExist("amenity", amenities.map((a) => a.amenityKey));
  await boatRepository.replaceAmenities(boatId, amenities);
  await applyStepProgress(boatId, OnboardingStep.AMENITIES);
  return getBoatState(boatId);
}

/* ----------------------- Step 4: Location -------------------------- */

export async function updateLocation(boatId: string, input: LocationInput) {
  await assertKeysExist("featureDefinition", input.features.map((f) => f.key));
  await boatRepository.upsertFeatureValues(boatId, input.features);
  await applyStepProgress(boatId, OnboardingStep.LOCATION);
  return getBoatState(boatId);
}

/** That definition arrived with a later migration than the other location fields. */
const knowsGooglePlaceId = async () =>
  (await onboardingLookupRepository.countByKeys("featureDefinition", ["google_place_id"])) === 1;

/**
 * Fills a new draft with the place the team picked for the captain. An Istanbul boat gets
 * the harbour next to it as its departure port; any other boat gets the pin. The pin's step
 * stays open: whoever fills the listing still confirms it on the map.
 */
export async function prefillLocation(boatId: string, place: BoatStartLocation) {
  const boat = await getBoatState(boatId);
  const harbour = nearestIstanbulHarbour(place.latitude, place.longitude);
  if (isIstanbulBoat(boat.structuredRules)) {
    return harbour ? updateIstanbulProfile(boatId, { ports: [harbour.slug] }) : boat;
  }
  // The other flow is for the Aegean and the Mediterranean.
  if (harbour || place.region === "İstanbul") return boat;
  const features = (
    [
      ["country", place.country],
      ["region", place.region],
      ["city", place.city],
      ["marina", place.marina],
      ["latitude", String(place.latitude)],
      ["longitude", String(place.longitude)],
      ["address", place.address],
      ["google_place_id", (await knowsGooglePlaceId()) ? place.placeId : null],
    ] as const
  ).flatMap(([key, value]) => (value ? [{ key, value }] : []));
  await assertKeysExist("featureDefinition", features.map((f) => f.key));
  await boatRepository.upsertFeatureValues(boatId, features);
  return getBoatState(boatId);
}

/* ------------------- Step 5: Description & rules ------------------- */

export async function updateDescriptionRules(boatId: string, input: DescriptionRulesInput) {
  const fieldValues = (input.fieldValues ?? {}) as StructuredRulesMap;
  const structuredRules = withoutSystemRules(fieldValues);
  delete structuredRules.listing_title;
  delete structuredRules.description;
  const title = input.title ?? String(fieldValues.listing_title ?? "");
  const description = input.description ?? String(fieldValues.description ?? "");
  assertListingTextClean([title, description]);

  await boatRepository.setDescriptionRules(boatId, { title, description, structuredRules });
  await applyStepProgress(boatId, OnboardingStep.DESCRIPTION_RULES);
  return getBoatState(boatId);
}

/* ------------------------ İstanbul tekneleri ----------------------- */

/** Koşul cevaplarının, ilan sayfasının zaten okuduğu kural anahtarlarındaki karşılığı. */
function conditionRuleMirror(conditions: NonNullable<IstanbulProfile["conditions"]>): StructuredRulesMap {
  const patch: StructuredRulesMap = {};
  const allowed = (key: string) => (conditions[key] ? conditions[key] !== "no" : undefined);
  const set = (ruleKey: string, value: boolean | undefined) => {
    if (value !== undefined) patch[ruleKey] = value;
  };
  set("alcohol_allowed", allowed("alcohol"));
  set("outside_food_drink_allowed", allowed("outside_food"));
  set("smoking_outdoor_only", allowed("smoking"));
  set("music_system_allowed", allowed("music"));
  const pets = allowed("pets");
  set("pets_not_allowed", pets === undefined ? undefined : !pets);
  return patch;
}

/**
 * Saves one or more sections of an Istanbul boat's profile (departure port, schedule,
 * conditions, menus, payment …). Sections not sent stay as they are. Values that the
 * rest of the system already understands are mirrored into their usual places:
 * the port becomes the boat's location; the minimum duration, the house rules, the
 * prepayment share and the cancellation policy land in the keys the listing page and
 * the checkout read.
 */
export async function updateIstanbulProfile(boatId: string, patch: IstanbulProfilePatch) {
  const boat = await getBoatState(boatId);
  if (!isIstanbulBoat(boat.structuredRules)) {
    throw badRequest("Bu tekne İstanbul akışıyla açılmamış");
  }

  // The profile keeps only how the remainder is paid; the two rule answers go to their keys.
  const { payment, ...sections } = patch;
  const next: IstanbulProfile = { ...readIstanbulProfile(boat.structuredRules), ...sections };
  if (payment) next.payment = { remainingMethods: payment.remainingMethods };
  const rules: StructuredRulesMap = { [ISTANBUL_PROFILE_KEY]: serializeIstanbulProfile(next) };

  if (payment) {
    rules[ISTANBUL_DEPOSIT_RULE_KEY] = payment.depositType;
    rules[ISTANBUL_CANCELLATION_RULE_KEY] = payment.cancellationPolicy;
  }
  if (patch.schedule) rules[ISTANBUL_MIN_DURATION_RULE_KEY] = `${patch.schedule.minHours} saat`;
  if (patch.menus || patch.packages || patch.extras) rules[ISTANBUL_SERVICES_RULE_KEY] = istanbulServicesText(next);
  if (patch.conditions) Object.assign(rules, conditionRuleMirror(patch.conditions));
  await boatRepository.mergeStructuredRules(boatId, rules);

  const home = patch.ports?.[0] ? getIstanbulHarbour(patch.ports[0]) : undefined;
  if (home) {
    const features: Array<{ key: string; value: string | null }> = [
      { key: "country", value: "Türkiye" },
      { key: "region", value: "Marmara" },
      { key: "city", value: "İstanbul" },
      { key: "marina", value: home.name },
      { key: "latitude", value: String(home.latitude) },
      { key: "longitude", value: String(home.longitude) },
      { key: "address", value: `${home.name}, ${home.district}, İstanbul` },
    ];
    await assertKeysExist("featureDefinition", features.map((f) => f.key));
    // The pin is the harbour from our own list, not a Google place: clear an older id.
    if (await knowsGooglePlaceId()) features.push({ key: "google_place_id", value: null });
    await boatRepository.upsertFeatureValues(boatId, features);
    await applyStepProgress(boatId, OnboardingStep.LOCATION);
  }

  return getBoatState(boatId);
}

/* ----------------------- Step 7: Pricing & extras ------------------ */

export async function updatePricing(boatId: string, input: PricingInput) {
  await assertKeysExist("listingModelOption", input.pricing.map((p) => p.listingModelKey));
  await boatRepository.replacePricing(boatId, input.pricing);

  const patch = withoutSystemRules((input.bookingFields ?? {}) as StructuredRulesMap);
  // On an Istanbul boat these come from the profile; the price step must not blank them.
  if (Object.keys(patch).some((key) => ISTANBUL_PROFILE_OWNED_RULE_KEYS.includes(key))) {
    const boat = await getBoatState(boatId);
    if (isIstanbulBoat(boat.structuredRules)) {
      for (const key of ISTANBUL_PROFILE_OWNED_RULE_KEYS) delete patch[key];
    }
  }
  if (input.contactForFuelCost !== undefined) {
    patch.contactForFuelCost = input.contactForFuelCost;
  }
  if (Object.keys(patch).length > 0) {
    await boatRepository.mergeStructuredRules(boatId, patch);
  }

  await applyStepProgress(boatId, OnboardingStep.PRICING);
  return getBoatState(boatId);
}

export function addExtra(boatId: string, input: ExtraInput) {
  return boatRepository.addExtra(boatId, input);
}

export async function updateExtra(boatId: string, extraId: string, input: ExtraInput) {
  const extra = await boatRepository.updateExtra(boatId, extraId, input);
  if (!extra) throw notFound("Extra not found");
  return extra;
}

export async function deleteExtra(boatId: string, extraId: string) {
  const ok = await boatRepository.deleteExtra(boatId, extraId);
  if (!ok) throw notFound("Extra not found");
  return { deleted: extraId };
}

/* --------------------------- Step 5: Photos ------------------------ */

export async function createPhotoUploadUrl(boatId: string, fileName: string) {
  const path = `${boatId}/${randomUUID()}-${storageFileName(fileName, "photo")}`;
  const { data, error } = await getSupabaseAdmin()
    .storage.from(PHOTOS_BUCKET)
    .createSignedUploadUrl(path);
  if (error) throw storageUnavailable(error);
  return { bucket: PHOTOS_BUCKET, path, token: data.token, signedUrl: data.signedUrl };
}

export async function registerPhoto(
  boatId: string,
  storagePath: string,
  altText?: string | null,
  isCover?: boolean
) {
  assertOwnedStoragePath(storagePath, boatFolder(boatId));
  await assertUploadedFile(PHOTOS_BUCKET, storagePath, "photo");
  const photo = await saveAsWebp(PHOTOS_BUCKET, storagePath, async (finalPath) => {
    // Counted after the conversion, which takes a moment: another photo may have been added meanwhile.
    const count = await boatRepository.countPhotos(boatId);
    const makeCover = isCover ?? count === 0;
    if (makeCover) await boatRepository.clearCoverFlags(boatId);
    return boatRepository.addPhoto(boatId, {
      storagePath: finalPath,
      publicUrl: publicUrl(PHOTOS_BUCKET, finalPath),
      altText: altText ?? null,
      isCover: makeCover,
      sortOrder: await boatRepository.nextPhotoOrder(boatId),
    });
  });
  await applyStepProgress(boatId, OnboardingStep.PHOTOS);
  return photo;
}

export function reorderPhotos(boatId: string, order: { id: string; sortOrder: number }[]) {
  return boatRepository.reorderPhotos(boatId, order);
}

export async function setCoverPhoto(boatId: string, photoId: string) {
  const photos = await boatRepository.setCover(boatId, photoId);
  if (!photos) throw notFound("Photo not found");
  return photos;
}

export async function deletePhoto(boatId: string, photoId: string) {
  const photo = await boatRepository.findPhoto(boatId, photoId);
  if (!photo) throw notFound("Photo not found");
  // Rows registered before path checks existed may point at another boat's file: drop the row only.
  if (isOwnedStoragePath(photo.storagePath, boatFolder(boatId))) {
    await getSupabaseAdmin().storage.from(PHOTOS_BUCKET).remove([photo.storagePath]);
  }
  await boatRepository.deletePhoto(photoId);
  return { deleted: photoId };
}

/* ---------------------- Boat plan (Stay Included) ------------------ */

export async function createBoatPlanUploadUrl(boatId: string, fileName: string) {
  const path = `${boatId}/boat-plan/${randomUUID()}-${storageFileName(fileName, "boat-plan")}`;
  const { data, error } = await getSupabaseAdmin()
    .storage.from(PHOTOS_BUCKET)
    .createSignedUploadUrl(path);
  if (error) throw storageUnavailable(error);
  return { bucket: PHOTOS_BUCKET, path, token: data.token, signedUrl: data.signedUrl };
}

export async function registerBoatPlan(boatId: string, storagePath: string) {
  assertOwnedStoragePath(storagePath, boatPlanFolder(boatId));
  await assertUploadedFile(PHOTOS_BUCKET, storagePath, "boat-plan");
  const url = publicUrl(PHOTOS_BUCKET, storagePath);
  await boatRepository.setBoatPlanUrl(boatId, url);
  await applyStepProgress(boatId, OnboardingStep.PHOTOS);
  return getBoatState(boatId);
}

export async function deleteBoatPlan(boatId: string) {
  const boat = await getBoatState(boatId);
  const existing = boat.features.find((f) => f.key === "boat_plan")?.value;
  if (existing) {
    const needle = `/public/${PHOTOS_BUCKET}/`;
    const idx = existing.indexOf(needle);
    if (idx >= 0) {
      const storagePath = decodeURIComponent(existing.slice(idx + needle.length));
      // The plan URL is a feature value the captain can edit, so never trust it for deletes.
      if (isOwnedStoragePath(storagePath, boatFolder(boatId))) {
        await getSupabaseAdmin().storage.from(PHOTOS_BUCKET).remove([storagePath]);
      }
    }
  }
  await boatRepository.setBoatPlanUrl(boatId, null);
  return getBoatState(boatId);
}

/* --------------------------- Step 7: Documents --------------------- */

export async function createDocumentUploadUrl(
  boatId: string,
  documentTypeKey: string,
  fileName: string
) {
  if (!(await boatRepository.documentTypeExists(documentTypeKey))) {
    throw badRequest("Unknown document type");
  }
  const path = `${boatId}/${documentTypeKey}/${randomUUID()}-${storageFileName(fileName, "document")}`;
  const { data, error } = await getSupabaseAdmin()
    .storage.from(DOCUMENTS_BUCKET)
    .createSignedUploadUrl(path);
  if (error) throw storageUnavailable(error);
  return { bucket: DOCUMENTS_BUCKET, path, token: data.token, signedUrl: data.signedUrl };
}

export async function registerDocument(
  boatId: string,
  documentTypeKey: string,
  storagePath: string
) {
  if (!(await boatRepository.documentTypeExists(documentTypeKey))) {
    throw badRequest("Unknown document type");
  }
  assertOwnedStoragePath(storagePath, documentFolder(boatId, documentTypeKey));
  await assertUploadedFile(DOCUMENTS_BUCKET, storagePath, "document");
  const doc = await boatRepository.addDocument(boatId, documentTypeKey, storagePath, null);
  await applyStepProgress(boatId, OnboardingStep.DOCUMENTS);
  return doc;
}

export async function deleteDocument(boatId: string, documentId: string) {
  const doc = await boatRepository.findDocument(boatId, documentId);
  if (!doc) throw notFound("Document not found");
  if (isOwnedStoragePath(doc.storagePath, boatFolder(boatId))) {
    await getSupabaseAdmin().storage.from(DOCUMENTS_BUCKET).remove([doc.storagePath]);
  }
  await boatRepository.deleteDocument(documentId);
  return { deleted: documentId };
}

/* --------------------------- Submit -------------------------------- */

/**
 * The checks a listing must pass before it can leave the draft state, for the
 * captain's "İncelemeye gönder" and the admin panel's "Yayınla" alike.
 */
export async function assertReadyToSubmit(boatId: string) {
  const boat = await getBoatState(boatId);
  if (boat.status !== BoatStatus.DRAFT && boat.status !== BoatStatus.REJECTED) {
    throw conflict(`Boat cannot be submitted from status ${boat.status}`);
  }
  if (!boat.progress.isReadyForReview) {
    throw badRequest("Onboarding is not complete yet");
  }
  if (boat.photos.length === 0) throw badRequest("At least one photo is required");
  if (boat.pricing.length === 0) throw badRequest("Pricing is required");
  if (isIstanbulBoat(boat.structuredRules)) {
    const missing = missingIstanbulSections(readIstanbulProfile(boat.structuredRules), boat.structuredRules);
    if (missing.length > 0) throw badRequest(`Eksik bölümler: ${missing.join(", ")}`);
    if (boat.photos.length < ISTANBUL_MIN_PHOTOS) {
      throw badRequest(`Eksik fotoğraf: en az ${ISTANBUL_MIN_PHOTOS} fotoğraf gerekiyor, şu an ${boat.photos.length} var`);
    }
  }
  return boat;
}

export async function submitForReview(boatId: string) {
  const boat = await assertReadyToSubmit(boatId);

  await boatRepository.markSubmitted(boatId);

  // Notify all active moderators. Awaited: a Vercel function may stop right after the response. Never fails the submission.
  await prisma.profile.findUnique({ where: { id: boat.ownerId }, select: { email: true, fullName: true } })
    .then((owner) =>
      sendModeratorNewListingEmail({
        boatId,
        boatTitle: boat.title ?? null,
        ownerEmail: owner?.email ?? null,
        ownerName: owner?.fullName ?? null,
        photoUrl: (boat.photos.find((p) => p.isCover) ?? boat.photos[0])?.publicUrl ?? null,
      })
    )
    .catch(() => {});

  return getBoatState(boatId);
}

export async function updateApprovalType(boatId: string, approvalType: ApprovalType) {
  await boatRepository.updateApprovalType(boatId, approvalType);
  return getBoatState(boatId);
}

/* --------------------------- Draft autosave --------------------------- */

export async function saveDraft(boatId: string, input: BoatDraftPatchInput) {
  const { step, data } = input;

  switch (step) {
    case OnboardingStep.LISTING_MODEL: {
      const parsed = parseDetailed(draftListingModelSchema, data);
      const boat = await getBoatState(boatId);
      if (parsed.listingModelKeys !== undefined) {
        if (parsed.listingModelKeys.length > 0) {
          await assertKeysExist("listingModelOption", parsed.listingModelKeys);
        }
        await boatRepository.replaceListingModels(
          boatId,
          parsed.listingModelKeys,
          parsed.approvalType ?? boat.approvalType
        );
      } else if (parsed.approvalType) {
        await boatRepository.updateApprovalType(boatId, parsed.approvalType);
      }
      break;
    }
    case OnboardingStep.BOAT_TYPE_FEATURES: {
      const parsed = parseDetailed(draftBoatTypeFeaturesSchema, data);
      const features = sanitizeFeatureWrites(parsed.features ?? []);
      if (parsed.noCrewMembers) {
        const existing = features.find((f) => f.key === "number_of_crew_members");
        if (existing) existing.value = "0";
        else features.push({ key: "number_of_crew_members", value: "0" });
      }
      if (features.length > 0) {
        await assertKeysExist("featureDefinition", features.map((f) => f.key));
        await boatRepository.upsertFeatureValues(boatId, features);
      }
      const meta = {
        engineType: parsed.engineType,
        cabinConfigurations: parsed.cabinConfigurations,
      };
      if (parsed.boatTypeKey) {
        await assertKeysExist("boatTypeOption", [parsed.boatTypeKey]);
        await boatRepository.setBoatTypeAndFeatures(
          boatId,
          parsed.boatTypeKey,
          features,
          meta
        );
      } else if (parsed.engineType !== undefined) {
        await boatRepository.updateEngineType(boatId, parsed.engineType ?? null);
      } else if (parsed.cabinConfigurations !== undefined) {
        const boat = await getBoatState(boatId);
        const typeKey = boat.boatType?.key;
        if (typeKey) {
          await boatRepository.setBoatTypeAndFeatures(boatId, typeKey, features, meta);
        }
      }
      break;
    }
    case OnboardingStep.AMENITIES: {
      const parsed = parseDetailed(draftAmenitiesSchema, data);
      if (parsed.amenities?.length) {
        const amenities = parsed.amenities.map((a) => ({
          amenityKey: a.amenityKey,
          isIncluded: a.isIncluded ?? true,
          isExtra: a.isExtra ?? false,
          extraPrice: a.extraPrice ?? null,
          currency: a.currency ?? null,
        }));
        await assertKeysExist("amenity", amenities.map((a) => a.amenityKey));
        await boatRepository.replaceAmenities(boatId, amenities);
      }
      break;
    }
    case OnboardingStep.LOCATION: {
      const parsed = parseDetailed(draftLocationSchema, data);
      if (parsed.features?.length) {
        await assertKeysExist("featureDefinition", parsed.features.map((f) => f.key));
        await boatRepository.upsertFeatureValues(boatId, parsed.features);
      }
      break;
    }
    case OnboardingStep.DESCRIPTION_RULES: {
      const parsed = parseDetailed(draftDescriptionRulesSchema, data);
      const fieldValues = (parsed.fieldValues ?? {}) as StructuredRulesMap;
      const structuredRules = withoutSystemRules(fieldValues);
      delete structuredRules.listing_title;
      delete structuredRules.description;
      const title = parsed.title ?? String(fieldValues.listing_title ?? "");
      const description = parsed.description ?? String(fieldValues.description ?? "");
      // Autosave of a published listing is public at once: the same rule as the explicit save.
      assertListingTextClean([title, description]);
      await boatRepository.setDescriptionRules(boatId, { title, description, structuredRules });
      break;
    }
    case OnboardingStep.PRICING: {
      const parsed = parseDetailed(draftPricingSchema, data);
      if (parsed.pricing?.length) {
        await assertKeysExist(
          "listingModelOption",
          parsed.pricing.map((p) => p.listingModelKey)
        );
        await boatRepository.replacePricing(
          boatId,
          parsed.pricing.map((p) => ({
            listingModelKey: p.listingModelKey,
            price: p.price,
            currency: p.currency ?? "TRY",
          }))
        );
      }
      const patch = withoutSystemRules((parsed.bookingFields ?? {}) as StructuredRulesMap);
      if (parsed.contactForFuelCost !== undefined) {
        patch.contactForFuelCost = parsed.contactForFuelCost;
      }
      if (Object.keys(patch).length > 0) {
        await boatRepository.mergeStructuredRules(boatId, patch);
      }
      break;
    }
    case OnboardingStep.PHOTOS:
    case OnboardingStep.DOCUMENTS:
      break;
    default:
      break;
  }

  await boatRepository.touchDraft(boatId, step);
  return getBoatState(boatId);
}

export async function deleteBoat(boatId: string) {
  await getBoatState(boatId);
  // bookings → booking_payments cascade on delete; keep the financial history instead.
  if ((await prisma.booking.count({ where: { boatId } })) > 0) {
    throw conflict("Rezervasyon geçmişi olan tekne silinemez. İlanı kaldırmak için destek ekibine yaz.");
  }
  const paths = await boatRepository.listStoragePaths(boatId);
  const admin = getSupabaseAdmin();
  const own = (p: string) => isOwnedStoragePath(p, boatFolder(boatId));

  const photoPaths = paths.photos.filter(own);
  const documentPaths = paths.documents.filter(own);
  if (photoPaths.length > 0) {
    await admin.storage.from(PHOTOS_BUCKET).remove(photoPaths);
  }
  if (documentPaths.length > 0) {
    await admin.storage.from(DOCUMENTS_BUCKET).remove(documentPaths);
  }
  if (paths.boatPlan && own(paths.boatPlan)) {
    await admin.storage.from(PHOTOS_BUCKET).remove([paths.boatPlan]);
  }

  try {
    await boatRepository.deleteBoat(boatId);
  } catch {
    throw conflict("Tekne silinemedi — aktif rezervasyonlar olabilir.");
  }

  return { deleted: boatId };
}
