import { randomUUID } from "node:crypto";
import { profileRepository } from "@ahoy/database";
import { isSupabasePublicObjectUrl, type ProfileSetupInput } from "@ahoy/shared";
import { env } from "../../../config/env.js";
import { badRequest } from "../../../lib/errors.js";
import { storageFileName } from "../../../lib/sanitize.js";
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

export function updateProfile(userId: string, input: ProfileSetupInput) {
  if (!isAvatarUrlInProject(input.avatarUrl)) {
    throw badRequest("Kaptan fotoğrafı bu projenin Supabase depolamasında olmalı");
  }
  return profileRepository.updateOwnerProfile(userId, input);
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
