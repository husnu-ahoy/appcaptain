/**
 * public/ altındaki fotoğrafların küçük boylarını derlemede hazırlar: public/boylar/<en>/<yol>.webp
 * (lib/imageLoader.ts bu adresleri üretir). Klasör depoya girmez, her derlemede yeniden kurulur.
 *
 * public/boylar/surum.txt: bütün fotoğrafların içeriğinden çıkan kısa sürüm. Adreslerin sonuna "?v=" olarak
 * eklenir (next.config → NEXT_PUBLIC_IMAGE_VERSION). Aynı adla yeni fotoğraf konunca adres değişir; yoksa
 * tarayıcılar eski fotoğrafı bir gün boyunca saklayıp göstermeye devam ediyordu.
 */
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = fileURLToPath(new URL("../public", import.meta.url));
const out = join(root, "boylar");
// lib/imageLoader.ts: IMAGE_WIDTHS ile aynı olmalı (aşağıda denetlenir).
const WIDTHS = [256, 384, 640, 828, 1080, 1920, 2560];

const loader = await readFile(new URL("../lib/imageLoader.ts", import.meta.url), "utf8");
if (!loader.includes(`IMAGE_WIDTHS = [${WIDTHS.join(", ")}]`)) throw new Error("build-images: enler lib/imageLoader.ts ile aynı değil");

await rm(out, { recursive: true, force: true });
const files = (await readdir(root, { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile() && /\.(webp|jpe?g|png)$/i.test(f.name))
  .map((f) => join(f.parentPath, f.name));

/** Fotoğrafın yolu → içeriğinin özeti; sürüm bunlardan çıkar. */
const digests = new Map();

async function build(file) {
  const input = await readFile(file);
  const { width: own = 0, orientation = 1 } = await sharp(input).metadata();
  const source = relative(root, file).split(sep).join("/");
  digests.set(source, createHash("sha256").update(input).digest("hex"));
  for (const width of WIDTHS) {
    const small = await sharp(input).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 78, effort: 3 }).toBuffer();
    // Özgün dosya zaten bu boyda ve daha hafifse yeniden sıkıştırma: kalitesi düşmesin.
    const keep = own <= width && orientation === 1 && /\.webp$/i.test(file) && input.length <= small.length * 1.6;
    const target = join(out, String(width), `${source}.webp`);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, keep ? input : small);
  }
}

const queue = [...files];
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await build(queue.pop()); }));
// Sıra dosya sisteminden bağımsız olsun diye yola göre dizilir: aynı fotoğraflar her makinede aynı sürümü verir.
const version = createHash("sha256")
  .update([...digests].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([path, digest]) => `${path}:${digest}`).join("\n"))
  .digest("hex")
  .slice(0, 10);
await writeFile(join(out, "surum.txt"), version);
console.log(`build-images: ${files.length} görsel × ${WIDTHS.length} boy hazır, sürüm ${version}`);
