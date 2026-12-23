import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import sharp from "sharp";

const { photoStore, saveAsWebp, toWebp } = await import("../src/lib/webp.ts");
const { ownAvatarPath } = await import("../src/modules/profile/services/profile.service.ts");
const { PHOTOS_BUCKET } = await import("../src/lib/supabase.ts");

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url));
const picture = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#00b0c0" } });
const near = (actual: number[], expected: number[]) =>
  assert.ok(actual.every((v, i) => Math.abs(v - expected[i]!) <= 6), `${actual} is not near ${expected}`);
async function pixel(file: Buffer, left: number, top: number): Promise<number[]> {
  return [...(await sharp(file).extract({ left, top, width: 1, height: 1 }).removeAlpha().raw().toBuffer())];
}

let files: Map<string, Buffer>;
let log: string[];
beforeEach(() => {
  files = new Map();
  log = [];
  photoStore.download = async (_b, path) => {
    const file = files.get(path);
    if (!file) throw new Error("not found");
    return file;
  };
  photoStore.upload = async (_b, path, body) => void (files.set(path, body), log.push("upload"));
  photoStore.remove = async (_b, path) => void (files.delete(path), log.push(`remove ${path}`));
});

test("JPEG, PNG and AVIF become WebP, at most 2560 px and never enlarged", async () => {
  for (const file of [await picture(3000, 1500).jpeg().toBuffer(), await picture(3000, 1500).png().toBuffer(), await picture(3000, 1500).avif({ effort: 0 }).toBuffer()]) {
    const { format, width, height } = await sharp((await toWebp(file))!).metadata();
    assert.deepEqual([format, width, height], ["webp", 2560, 1280]);
  }
  const small = await sharp((await toWebp(await picture(300, 200).jpeg().toBuffer()))!).metadata();
  assert.deepEqual([small.width, small.height], [300, 200]);
});

test("a sideways photo is turned upright and its metadata is dropped", async () => {
  const file = await picture(400, 200)
    .withExif({ IFD0: { Make: "Phone" }, IFD3: { GPSLatitude: "41/1 0/1 0/1" } })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
  const meta = await sharp((await toWebp(file))!).metadata();
  assert.deepEqual([meta.width, meta.height, meta.exif, meta.orientation], [200, 400, undefined, undefined]);
});

test("iPhone HEIC: opened, right way up, and the Display P3 colours are converted", async () => {
  const wide = (await toWebp(fixture("iphone-p3.heic")))!;
  const meta = await sharp(wide).metadata();
  assert.deepEqual([meta.format, meta.width, meta.height], ["webp", 320, 240]);
  near(await pixel(wide, 160, 50), [224, 16, 32]);
  near(await pixel(wide, 160, 200), [0, 176, 192]);
  const tall = await sharp((await toWebp(fixture("iphone-portrait.heic")))!).metadata();
  assert.deepEqual([tall.width, tall.height], [240, 320]);
});

test("WebP, PDF, animations and unknown files are left alone", async () => {
  const frame = (background: string) => sharp({ create: { width: 20, height: 20, channels: 3, background } }).png().toBuffer();
  const animation = await sharp([await frame("#f00"), await frame("#00f")], { join: { animated: true } }).gif().toBuffer();
  assert.equal((await sharp(animation).metadata()).pages, 2);
  for (const file of [await picture(20, 20).webp().toBuffer(), Buffer.from("%PDF-1.7\n"), animation, Buffer.from("<html>")]) {
    assert.equal(await toWebp(file), null);
  }
});

test("the original is deleted only after the WebP path has been saved", async () => {
  files.set("boat/a.jpg", await picture(50, 50).jpeg().toBuffer());
  const path = await saveAsWebp("b", "boat/a.jpg", async (p) => {
    log.push("save");
    assert.ok(files.has(p) && files.has("boat/a.jpg"));
    return p;
  });
  assert.match(path, /^boat\/[0-9a-f-]{36}\.webp$/);
  assert.deepEqual(log, ["upload", "save", "remove boat/a.jpg"]);
  assert.deepEqual([...files.keys()], [path]);
});

test("any failure keeps the original and the upload succeeds", async () => {
  const jpeg = await picture(50, 50).jpeg().toBuffer();
  const heic = fixture("iphone-p3.heic");
  const same = async (p: string) => p;
  for (const broken of [jpeg.subarray(0, 60), heic.subarray(0, 500)]) {
    files.set("boat/a.jpg", broken);
    assert.equal(await saveAsWebp("b", "boat/a.jpg", same), "boat/a.jpg");
    assert.ok(files.has("boat/a.jpg"));
  }
  files.set("boat/a.jpg", jpeg);
  photoStore.upload = async () => { throw new Error("storage down"); };
  assert.equal(await saveAsWebp("b", "boat/a.jpg", same), "boat/a.jpg");
  photoStore.download = async () => { throw new Error("storage down"); };
  assert.equal(await saveAsWebp("b", "boat/a.jpg", same), "boat/a.jpg");
  assert.ok(files.has("boat/a.jpg"));
});

test("when the database refuses, the WebP is removed and the original stays", async () => {
  files.set("boat/a.jpg", await picture(50, 50).jpeg().toBuffer());
  await assert.rejects(saveAsWebp("b", "boat/a.jpg", async () => { throw new Error("db"); }), /db/);
  assert.deepEqual([...files.keys()], ["boat/a.jpg"]);
});

test("a failed delete does not fail the upload", async () => {
  files.set("boat/a.jpg", await picture(50, 50).jpeg().toBuffer());
  photoStore.remove = async () => { throw new Error("storage down"); };
  assert.match(await saveAsWebp("b", "boat/a.jpg", async (p) => p), /\.webp$/);
});

test("only a photo in the captain's own folder is converted for the profile", () => {
  const at = (path: string) => `https://x.supabase.co/storage/v1/object/public/${path}`;
  assert.equal(ownAvatarPath(at(`${PHOTOS_BUCKET}/profiles/me/1-a.jpg`), "me"), "profiles/me/1-a.jpg");
  for (const other of [`${PHOTOS_BUCKET}/profiles/you/1.jpg`, `${PHOTOS_BUCKET}/boat1/1.jpg`, `other/profiles/me/1.jpg`, `${PHOTOS_BUCKET}/profiles/me/%2e%2e%2fyou/1.jpg`, `${PHOTOS_BUCKET}/profiles/me/%zz`]) {
    assert.equal(ownAvatarPath(at(other), "me"), null, other);
  }
});
