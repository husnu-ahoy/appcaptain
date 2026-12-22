import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";

const { assertUploadedFile, detectFileType, uploadedFile } = await import("../src/lib/upload-check.ts");
const { csvCell } = await import("../src/lib/csv.ts");
const { asClientError, HttpError } = await import("../src/lib/errors.ts");

const bytes = (...parts: (string | number[])[]) =>
  Buffer.concat(parts.map((p) => (typeof p === "string" ? Buffer.from(p, "latin1") : Buffer.from(p))));
const JPEG = bytes([0xff, 0xd8, 0xff, 0xe0], "JFIF");
const PNG = bytes([0x89], "PNG\r\n", [0x1a, 0x0a]);
const PDF = bytes("%PDF-1.7\n");
const HTML = bytes("<!doctype html><script>alert(1)</script>");
const SVG = bytes('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>');
const EXE = bytes("MZ", [0x90, 0]);

let head: Uint8Array | null;
let removed: string[];
beforeEach(() => {
  removed = [];
  uploadedFile.readHead = async () => head;
  uploadedFile.remove = async (bucket, path) => void removed.push(`${bucket}/${path}`);
});

test("the type is read from the bytes", () => {
  assert.equal(detectFileType(JPEG), "jpeg");
  assert.equal(detectFileType(PNG), "png");
  assert.equal(detectFileType(bytes("GIF89a")), "gif");
  assert.equal(detectFileType(bytes("RIFF", [1, 2, 3, 4], "WEBP")), "webp");
  assert.equal(detectFileType(bytes([0, 0, 0, 0x20], "ftypavif")), "avif");
  assert.equal(detectFileType(bytes([0, 0, 0, 0x18], "ftypheic")), "heic");
  assert.equal(detectFileType(PDF), "pdf");
  for (const other of [HTML, SVG, EXE, bytes(""), bytes("<html>%PDF-1.7"), bytes([0, 0, 0, 0x18], "ftypmp42")]) {
    assert.equal(detectFileType(other), null);
  }
});

test("a file that is not what the slot accepts is refused and deleted", async () => {
  for (const [content, kind] of [[HTML, "photo"], [SVG, "photo"], [PDF, "photo"], [EXE, "document"], [HTML, "boat-plan"]] as const) {
    head = content;
    removed = [];
    await assert.rejects(assertUploadedFile("b", "x/y.jpg", kind), (e: unknown) => e instanceof HttpError && e.statusCode === 400 && e.code === "UNSUPPORTED_FILE_CONTENT");
    assert.deepEqual(removed, ["b/x/y.jpg"]);
  }
});

test("real files pass; a missing one is 400; an unreachable store is 502 and deletes nothing", async () => {
  for (const [content, kind] of [[JPEG, "photo"], [PNG, "boat-plan"], [PDF, "boat-plan"], [PDF, "document"], [JPEG, "document"]] as const) {
    head = content;
    await assertUploadedFile("b", "p", kind);
  }
  head = null;
  await assert.rejects(assertUploadedFile("b", "p", "photo"), (e: { statusCode: number }) => e.statusCode === 400);
  uploadedFile.readHead = async () => { throw new Error("down"); };
  await assert.rejects(assertUploadedFile("b", "p", "photo"), (e: { statusCode: number }) => e.statusCode === 502);
  assert.deepEqual(removed, []);
});

test("CSV cells cannot start a spreadsheet formula", () => {
  for (const bad of ["=1+1", "+1", "-1+2", "@SUM(A1)", "\t=1", "\r=1"]) assert.match(csvCell(bad), /^"?'/, JSON.stringify(bad));
  assert.equal(csvCell("Ayşe"), csvCell("Ayşe"));
  assert.match(csvCell('a"b,c'), /^".*""/);
});

test("database refusals become client errors without the database's words", () => {
  const prismaError = (name: string, message: string, code?: string) => Object.assign(new Error(message), { name, code });
  const status = (e: Error) => asClientError(e)?.statusCode;
  assert.equal(status(prismaError("PrismaClientValidationError", "Argument `status`: Invalid value")), 400);
  assert.equal(status(prismaError("PrismaClientKnownRequestError", "Unique constraint", "P2002")), 409);
  assert.equal(status(prismaError("PrismaClientUnknownRequestError", 'violates check constraint "bookings_dates_check" 23514')), 400);
  assert.equal(status(prismaError("PrismaClientUnknownRequestError", "exclusion constraint 23P01")), 409);
  assert.equal(status(prismaError("PrismaClientInitializationError", "Can't reach database server")), undefined, "an outage stays a 500");
  assert.equal(asClientError(new Error("bug")), null);
  assert.doesNotMatch(asClientError(prismaError("PrismaClientUnknownRequestError", "check constraint bookings_dates_check"))!.message, /bookings_/);
});
