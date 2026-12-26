import { randomUUID } from "node:crypto";
import { profileRepository } from "@ahoy/database";
import { isSupabasePublicObjectUrl, type CaptainStoryPatch, type ProfileSetupInput } from "@ahoy/shared";
import { env } from "../../../config/env.js";
import { badRequest, notFound } from "../../../lib/errors.js";
import { storageFileName } from "../../../lib/sanitize.js";
import { uploadedFile } from "../../../lib/upload-check.js";
import { saveAsWebp } from "../../../lib/webp.js";
import { isOwnedStoragePath } from "../../boat-onboarding/storage-paths.js";
import { PHOTOS_BUCKET, getSupabaseAdmin, publicUrl, storageUnavailable } from "../../../lib/supabase.js";

/**
 * The shared schema already requires a public Supabase Storage URL; here the
 * host must also be *this* project's when SUPABASE_URL is configured (audit
 * A-21), so a profile cannot point at another tenant's bucket.
 */
export function isAvatarUrlInProject(avatarUrl: string, supabaseUrl: string | undefined = env.SUPABASE_URL): boolean {
  if (!isSupabasePublicObjectUrl(avatarUrl)) return false;
  if (!supabaseUrl) return true;
  try {
    return new URL(avatarUrl).hostname === new URL(supabaseUrl).hostname;
  } catch {
    return false;
  }
}

export function getProfile(userId: string) {
  return profileRepository.getOwnerProfile(userId);
}

/** The captain's text and answers for guests: only the fields sent change. */
export async function updateStory(userId: string, patch: CaptainStoryPatch) {
  const profile = await profileRepository.updateStory(userId, patch);
  if (!profile) throw notFound("Profil bulunamadı");
  return profile;
}

/** Storage path of a photo in this captain's own folder, or null for any other address. */
export function ownAvatarPath(avatarUrl: string, userId: string): string | null {
  const marker = `/storage/v1/object/public/${PHOTOS_BUCKET}/`;
  try {
    const { pathname } = new URL(avatarUrl);
    if (!pathname.startsWith(marker)) return null;
    const path = decodeURIComponent(pathname.slice(marker.length));
    return isOwnedStoragePath(path, `profiles/${userId}/`) ? path : null;
  } catch {
    return null;
  }
}

/** The avatar has no register step of its own, so a new photo becomes WebP when the profile is saved. */
export async function updateProfile(userId: string, input: ProfileSetupInput) {
  if (!isAvatarUrlInProject(input.avatarUrl)) {
    throw badRequest("Kaptan fotoğrafı bu projenin Supabase depolamasında olmalı");
  }
  const save = (avatarUrl: string) => profileRepository.updateOwnerProfile(userId, { ...input, avatarUrl });
  const current = (await profileRepository.getOwnerProfile(userId))?.avatarUrl;
  const path = ownAvatarPath(input.avatarUrl, userId);
  if (!path || input.avatarUrl === current) return save(input.avatarUrl);
  // The form was sent twice: the first save already replaced this file with its WebP.
  if (current && (await uploadedFile.readHead(PHOTOS_BUCKET, path).catch(() => undefined)) === null) return save(current);
  return saveAsWebp(PHOTOS_BUCKET, path, (finalPath) =>
    save(finalPath === path ? input.avatarUrl : publicUrl(PHOTOS_BUCKET, finalPath))
  );
}

export async function createAvatarUploadUrl(userId: string, fileName: string) {
  const path = `profiles/${userId}/${randomUUID()}-${storageFileName(fileName, "avatar")}`;
  const { data, error } = await getSupabaseAdmin()
    .storage.from(PHOTOS_BUCKET)
    .createSignedUploadUrl(path);
  if (error) throw storageUnavailable(error);
  return {
    bucket: PHOTOS_BUCKET,
    path,
    token: data.token,
    signedUrl: data.signedUrl,
    publicUrl: publicUrl(PHOTOS_BUCKET, path),
  };
}
