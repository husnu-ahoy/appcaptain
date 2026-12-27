import { DOCUMENTS_BUCKET, EXPERIENCE_PHOTOS_BUCKET, getSupabaseAdmin, PHOTOS_BUCKET } from "../../../lib/supabase.js";
import { env } from "../../../config/env.js";

/**
 * Every file of a closed account. Upload paths are minted by the API inside one
 * folder per boat, captain or profile, so whole folders go, including uploads
 * that never reached a listing.
 */

const PAGE = 100;

/** Storage answered with an error: the next daily run tries again. */
class StorageFailed extends Error {
  override name = "StorageFailed";
}

async function listFolder(bucket: string, folder: string): Promise<string[]> {
  const files: string[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await getSupabaseAdmin().storage.from(bucket).list(folder, { limit: PAGE, offset });
    if (error) throw new StorageFailed(bucket);
    for (const item of data) {
      const path = `${folder}/${item.name}`;
      // A folder has no metadata of its own.
      if (item.metadata) files.push(path);
      else files.push(...(await listFolder(bucket, path)));
    }
    if (data.length < PAGE) return files;
  }
}

async function removeFiles(bucket: string, paths: string[]): Promise<void> {
  for (let i = 0; i < paths.length; i += PAGE) {
    const { error } = await getSupabaseAdmin().storage.from(bucket).remove(paths.slice(i, i + PAGE));
    if (error) throw new StorageFailed(bucket);
  }
}

/** Bucket and path of an address in this project's storage; null for anything else. */
export function storageObject(url: string | null, supabaseUrl: string | undefined = env.SUPABASE_URL): { bucket: string; path: string } | null {
  if (!url || !supabaseUrl) return null;
  try {
    const { host, pathname } = new URL(url);
    if (host !== new URL(supabaseUrl).host) return null;
    const match = /^\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/(.+)$/.exec(pathname);
    return match ? { bucket: decodeURIComponent(match[1]!), path: decodeURIComponent(match[2]!) } : null;
  } catch {
    return null;
  }
}

async function removeAll(owner: { captainId: string; boatIds: string[]; documentUrls: (string | null)[] }): Promise<void> {
  const folders: [bucket: string, folder: string][] = [
    [PHOTOS_BUCKET, `profiles/${owner.captainId}`],
    [EXPERIENCE_PHOTOS_BUCKET, owner.captainId],
    ...owner.boatIds.flatMap((id): [string, string][] => [
      [PHOTOS_BUCKET, id],
      [DOCUMENTS_BUCKET, id],
    ]),
  ];
  for (const [bucket, folder] of folders) await removeFiles(bucket, await listFolder(bucket, folder));
  for (const url of owner.documentUrls) {
    const object = storageObject(url);
    if (object) await removeFiles(object.bucket, [object.path]);
  }
}

/** The captain's Google/Apple user in Supabase, when the captain app made it. */
async function removeSignIn(authUserId: string): Promise<void> {
  const { error } = await getSupabaseAdmin().auth.admin.deleteUser(authUserId);
  if (error && error.status !== 404) throw new StorageFailed("auth");
}

/** An object so tests can replace the calls (there is no Supabase in tests). */
export const accountFiles = { removeAll, removeSignIn };
