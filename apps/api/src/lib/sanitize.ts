import { HttpError } from "./errors.js";

/** Strip HTML tags and trim message bodies. */
export function sanitizeMessageBody(body: string): string {
  return body.replace(/<[^>]*>/g, "").trim();
}

/**
 * Make a user-supplied filename safe for a Supabase Storage key. Spaces and
 * special characters (e.g. "Screenshot 2026-06-04 at 3.10.36 PM.png") produce
 * "Invalid key" errors, so we lowercase, replace non-alphanumerics with dashes
 * and keep a short base + extension. Callers still prefix a random UUID for
 * uniqueness, so this only needs to guarantee a valid, readable key.
 */
export function sanitizeStorageFileName(fileName: string): string {
  const rawExt = fileName.includes(".") ? fileName.split(".").pop() ?? "" : "";
  const ext = rawExt.toLowerCase().replace(/[^a-z0-9]/g, "");
  const base =
    fileName
      .replace(/\.[^.]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .substring(0, 40) || "file";
  return ext ? `${base}.${ext}` : base;
}

/**
 * What each upload slot accepts. The browser chooses the Content-Type of a
 * signed upload itself, so the API refuses anything but the expected file
 * extensions before it mints the URL; the bucket's allowed_mime_types
 * (prisma/migrations/…_storage_bucket_limits) is the second layer that stops
 * a mislabelled HTML or SVG body. Keep both lists in step.
 */
export type UploadKind = "photo" | "boat-plan" | "document" | "avatar";

const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "avif", "gif", "heic", "heif"] as const;

export const ALLOWED_UPLOAD_EXTENSIONS: Record<UploadKind, ReadonlySet<string>> = {
  photo: new Set(IMAGE_EXTENSIONS),
  avatar: new Set(IMAGE_EXTENSIONS),
  // The boat plan may be a drawing or a scanned PDF.
  "boat-plan": new Set([...IMAGE_EXTENSIONS, "pdf"]),
  // Insurance, licence and registration: scans and phone photos.
  document: new Set(["pdf", "jpg", "jpeg", "png", "heic", "heif"]),
};

/** Sanitised storage file name, or a 400 when the extension is not allowed for this slot. */
export function storageFileName(fileName: string, kind: UploadKind): string {
  const safe = sanitizeStorageFileName(fileName);
  const ext = safe.includes(".") ? safe.slice(safe.lastIndexOf(".") + 1) : "";
  const allowed = ALLOWED_UPLOAD_EXTENSIONS[kind];
  if (!allowed.has(ext)) {
    throw new HttpError(
      400,
      `Bu dosya türü kabul edilmiyor${ext ? ` (.${ext})` : ""}. İzin verilenler: ${[...allowed].map((e) => `.${e}`).join(", ")}.`,
      "UNSUPPORTED_FILE_TYPE"
    );
  }
  return safe;
}
