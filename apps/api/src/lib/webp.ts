import { randomUUID } from "node:crypto";
import { crc32, deflateSync } from "node:zlib";
import { getSupabaseAdmin } from "./supabase.js";
import { detectFileType } from "./upload-check.js";

/**
 * Turns a photo the browser has put into Storage into WebP, at the moment the
 * API attaches it to a boat, an experience or a profile. Runs in this process
 * (sharp, plus heic-decode for iPhone photos: sharp's ready-made build cannot
 * open HEIC). Nothing here may break an upload: whatever goes wrong, the
 * original file is the one that is saved.
 */

const MAX_SIDE = 2560;
const QUALITY = 82;
/** Above every phone's 48 MP; a larger picture could exhaust the function's memory. */
const MAX_PIXELS = 50_000_000;
/** The buckets take at most 15 MB. */
const MAX_BYTES = 20 * 1024 * 1024;

/** An object so tests can stand in for Storage. */
export const photoStore = {
  download: async (bucket: string, path: string): Promise<Buffer> => {
    const { data, error } = await getSupabaseAdmin().storage.from(bucket).download(path);
    if (error) throw error;
    if (data.size > MAX_BYTES) throw new Error("file too large");
    return Buffer.from(await data.arrayBuffer());
  },
  upload: async (bucket: string, path: string, body: Buffer): Promise<void> => {
    const { error } = await getSupabaseAdmin().storage.from(bucket).upload(path, body, { contentType: "image/webp", upsert: false });
    if (error) throw error;
  },
  remove: async (bucket: string, path: string): Promise<void> => {
    const { error } = await getSupabaseAdmin().storage.from(bucket).remove([path]);
    if (error) throw error;
  },
};

const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** The colour profile inside a HEIC file ("colr" box, type "prof"); iPhones use Display P3. */
function heicProfile(file: Buffer): Buffer | null {
  const at = file.indexOf("colrprof", 0, "latin1");
  if (at < 4) return null;
  const size = file.readUInt32BE(at - 4); // the box: 4 size + 4 "colr" + 4 "prof" + profile
  const profile = file.subarray(at + 8, at - 4 + size);
  return size > 12 + 128 && profile.length === size - 12 ? profile : null;
}

/** A PNG with the profile attached, so sharp converts the colours to sRGB as it does for a JPEG. */
function withProfile(png: Buffer, profile: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from("iCCPicc\0\0", "latin1"), deflateSync(profile)]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(body.length - 4);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  const afterHeader = 8 + 25; // signature + IHDR
  return Buffer.concat([png.subarray(0, afterHeader), length, body, crc, png.subarray(afterHeader)]);
}

/** WebP bytes, or null for a file that stays as it is: already WebP, an animation, or not a photo. */
export async function toWebp(file: Buffer): Promise<Buffer | null> {
  const type = detectFileType(file.subarray(0, 1024));
  if (!type || type === "webp" || type === "pdf") return null;
  // Loaded on first use: if the native module is missing, only the conversion fails, not the API.
  const { default: sharp } = await import("sharp");
  const box = { width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true } as const;

  if (type === "heic") {
    const { default: heicDecode } = await import("heic-decode");
    const images = await heicDecode.all({ buffer: file });
    try {
      const image = images[0]!;
      if (image.width * image.height > MAX_PIXELS) throw new Error("too many pixels");
      const { width, height, data } = await image.decode();
      const pixels = sharp(Buffer.from(data.buffer, data.byteOffset, data.byteLength), { raw: { width, height, channels: 4 } })
        .removeAlpha()
        .resize(box);
      const profile = heicProfile(file);
      if (!profile) return await pixels.webp({ quality: QUALITY }).toBuffer();
      const png = await pixels.png({ compressionLevel: 0 }).toBuffer();
      return await sharp(withProfile(png, profile)).webp({ quality: QUALITY }).toBuffer();
    } finally {
      images.dispose();
    }
  }

  const options = { limitInputPixels: MAX_PIXELS, failOn: "error" } as const;
  if (type === "gif" && ((await sharp(file, options).metadata()).pages ?? 1) > 1) return null;
  // .rotate() applies the camera's orientation; metadata (GPS included) is not written to the output.
  return sharp(file, options).rotate().resize(box).webp({ quality: QUALITY }).toBuffer();
}

let queue: Promise<unknown> = Promise.resolve();
/** One conversion at a time per process: a full-size photo takes a few hundred MB while it is open. */
function oneAtATime<T>(work: () => Promise<T>): Promise<T> {
  const run = queue.then(work);
  queue = run.catch(() => undefined);
  return run;
}

/** Path of the new WebP next to the original, or null when the original is to be used. */
async function convert(bucket: string, path: string): Promise<string | null> {
  try {
    const webp = await oneAtATime(async () => toWebp(await photoStore.download(bucket, path)));
    if (!webp) return null;
    const target = `${path.slice(0, path.lastIndexOf("/") + 1)}${randomUUID()}.webp`;
    await photoStore.upload(bucket, target, webp);
    return target;
  } catch (err) {
    console.error("webp: original kept:", message(err));
    return null;
  }
}

/**
 * Saves an uploaded photo as WebP. `save` writes the final path to the
 * database; only after that is the original deleted. The caller must already
 * have checked that the path is inside the uploader's own folder.
 */
export async function saveAsWebp<T>(bucket: string, path: string, save: (finalPath: string) => Promise<T>): Promise<T> {
  const webp = await convert(bucket, path);
  const drop = (p: string) =>
    photoStore.remove(bucket, p).catch((err: unknown) => console.error("webp: file not deleted:", message(err)));
  if (!webp) return save(path);
  let saved: T;
  try {
    saved = await save(webp);
  } catch (err) {
    await drop(webp); // the original is still there, so the same request can be sent again
    throw err;
  }
  await drop(path);
  return saved;
}
