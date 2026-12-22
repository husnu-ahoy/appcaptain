import { env } from "../config/env.js";
import { HttpError, badRequest } from "./errors.js";
import type { UploadKind } from "./sanitize.js";
import { getSupabaseAdmin } from "./supabase.js";

/**
 * Looks at the first bytes of a file the browser has put into Storage, before
 * the API attaches it to a listing. The extension and the Content-Type are both
 * chosen by the uploader; the bytes are what a browser will really be served.
 * A file that is not what the slot accepts is deleted again.
 */

export type FileType = "jpeg" | "png" | "gif" | "webp" | "avif" | "heic" | "pdf";

const HEAD_BYTES = 1024;
const IMAGES: FileType[] = ["jpeg", "png", "gif", "webp", "avif", "heic"];

/** By family, not by exact extension: phones do save HEIC photos under a .jpg name. */
const ACCEPTED: Record<UploadKind, ReadonlySet<FileType>> = {
  photo: new Set(IMAGES),
  avatar: new Set(IMAGES),
  "boat-plan": new Set([...IMAGES, "pdf"]),
  document: new Set(["pdf", "jpeg", "png", "heic"]),
};

export function detectFileType(head: Uint8Array): FileType | null {
  const b = Buffer.from(head);
  const text = (from: number, to: number) => b.toString("latin1", from, to);
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (/^GIF8[79]a$/.test(text(0, 6))) return "gif";
  if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return "webp";
  if (text(4, 8) === "ftyp") {
    const brand = text(8, 12);
    if (/^avi[fs]$/.test(brand)) return "avif";
    if (/^(hei[cxms]|hev[cxms]|mif1|msf1)$/.test(brand)) return "heic";
  }
  // Only at the very start (after an optional BOM/whitespace): anything before it could be HTML.
  if (/^(\xef\xbb\xbf)?\s*%PDF-/.test(text(0, 32))) return "pdf";
  return null;
}

async function readHead(bucket: string, path: string): Promise<Uint8Array | null> {
  // The host is this project's own; the path was minted by this API and checked by the caller.
  const url = `${env.SUPABASE_URL}/storage/v1/object/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`;
  const key = env.SUPABASE_SERVICE_ROLE_KEY!;
  const res = await fetch(url, {
    headers: { authorization: `Bearer ${key}`, apikey: key, range: `bytes=0-${HEAD_BYTES - 1}` },
    redirect: "error",
    signal: AbortSignal.timeout(8_000),
  });
  if (res.status === 400 || res.status === 404) {
    await res.body?.cancel();
    return null; // Storage answers a missing object with 400 or 404
  }
  if (res.status === 416) {
    await res.body?.cancel();
    return new Uint8Array(); // an empty file has no first byte
  }
  if (!res.ok || !res.body) throw new Error(`storage answered ${res.status}`);
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = res.body.getReader();
  while (size < HEAD_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
  }
  await reader.cancel().catch(() => undefined); // a server that ignores Range must not send the whole file
  return Buffer.concat(chunks).subarray(0, HEAD_BYTES);
}

/** An object so tests can stand in for Storage. */
export const uploadedFile = {
  readHead,
  remove: async (bucket: string, path: string): Promise<void> => {
    await getSupabaseAdmin().storage.from(bucket).remove([path]);
  },
};

/** 400 unless the uploaded object exists and really is one of the file types the slot accepts. */
export async function assertUploadedFile(bucket: string, path: string, kind: UploadKind): Promise<void> {
  let head: Uint8Array | null;
  try {
    head = await uploadedFile.readHead(bucket, path);
  } catch (err) {
    console.error("upload check: storage could not be read", err instanceof Error ? err.message : err);
    throw new HttpError(502, "Dosya kontrol edilemedi. Lütfen tekrar dene.", "STORAGE_UNAVAILABLE");
  }
  if (!head) throw badRequest("Yüklenen dosya bulunamadı. Lütfen tekrar yükle.");
  const type = detectFileType(head);
  if (type && ACCEPTED[kind].has(type)) return;
  await uploadedFile.remove(bucket, path).catch(() => undefined);
  throw new HttpError(400, "Dosyanın içeriği kabul edilen türlerden biri değil.", "UNSUPPORTED_FILE_CONTENT");
}
