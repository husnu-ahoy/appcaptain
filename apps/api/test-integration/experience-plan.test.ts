import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import type { FastifyInstance } from "fastify";

/** The "what you'll do" steps a captain writes for an experience. Everyone and every address here is made up. */
const { prisma } = await import("@ahoy/database");
const { buildApp } = await import("../src/app.ts");

const run = randomUUID().slice(0, 8);
const captainId = randomUUID();
const strangerId = randomUUID();
const COVER = `https://foto.example/${run}/kapak.webp`;
const SECOND = `https://foto.example/${run}/iki.webp`;
const FOREIGN = "https://baska.example/yabanci.webp";

let app: FastifyInstance;
let experienceId = "";
let n = 0;
const bearer = (id: string) => ({ authorization: `Bearer ${jwt.sign({ sub: id, role: "OWNER", email: "x@example.com" }, process.env.JWT_SECRET!, { expiresIn: "10m" })}` });
const call = async (method: string, path: string, payload?: unknown, as = captainId) => {
  const res = await app.inject({ method: method as "GET", url: `/api/v1${path}`, headers: as ? bearer(as) : {}, payload: payload as object | undefined, remoteAddress: `10.70.0.${++n % 250}` });
  return { status: res.statusCode, body: res.json() };
};
const texts = {
  title: "Bodrum gün batımı yelken turu",
  shortDescription: "Bodrum körfezinde sakin bir gün batımı turu.",
  fullDescription: "Akşamüstü marinadan ayrılıyoruz, sakin bir koyda mola veriyoruz ve gün batımını denizden izliyoruz. Dönüşte çay ikram ediyoruz.",
  keywords: [],
};
const saveTexts = (over: object) => call("PUT", `/experiences/${experienceId}/steps/TITLE_DESCRIPTION`, { ...texts, ...over });
const saveMedia = (planSteps: unknown) => call("PUT", `/experiences/${experienceId}/steps/MEDIA`, { coverPhotoUrl: COVER, photoUrls: [SECOND], videoUrl: null, planSteps });

before(async () => {
  app = await buildApp();
  await app.ready();
  for (const [id, name] of [[captainId, "Deniz Kaptan"], [strangerId, "Başka Kaptan"]] as const) {
    await prisma.profile.create({ data: { id, email: `plan.${id.slice(0, 6)}.${run}@example.com`, fullName: name } });
  }
  const exp = await prisma.experience.create({ data: { captainId, title: texts.title, highlights: ["Eski madde"], coverPhotoUrl: COVER, photoUrls: [SECOND] } });
  experienceId = exp.id;
});

after(async () => {
  await app?.close();
  await prisma.$disconnect();
});

describe("experience plan steps", () => {
  test("an experience from before the steps existed still reads fine", async () => {
    const { status, body } = await call("GET", `/experiences/${experienceId}`);
    assert.equal(status, 200, JSON.stringify(body));
    assert.deepEqual(body.planSteps, []);
    assert.deepEqual(body.highlights, ["Eski madde"]);
  });

  test("titles and texts are saved; a photo must be one of the experience's own", async () => {
    const { status, body } = await saveTexts({
      highlights: ["istemcinin gönderdiği başlık yok sayılır"],
      planSteps: [
        { title: "  İskelede buluşma ", text: " Kaptanla tanışırız. ", photoUrl: SECOND },
        { title: "Koyda yüzme molası", text: "", photoUrl: FOREIGN },
      ],
    });
    assert.equal(status, 200, JSON.stringify(body));
    assert.deepEqual(body.planSteps, [
      { title: "İskelede buluşma", text: "Kaptanla tanışırız.", photoUrl: SECOND },
      { title: "Koyda yüzme molası", text: null, photoUrl: null },
    ]);
    assert.deepEqual(body.highlights, ["İskelede buluşma", "Koyda yüzme molası"], "the old list mirrors the step titles");
  });

  test("too many steps, or a step without a title, is refused", async () => {
    const many = Array.from({ length: 9 }, (_, i) => ({ title: `Adım ${i + 1}` }));
    assert.equal((await saveTexts({ highlights: many.map((s) => s.title), planSteps: many })).status, 400);
    assert.equal((await saveTexts({ highlights: ["x"], planSteps: [{ title: "  ", text: "başlıksız" }] })).status, 400);
    assert.equal((await call("GET", `/experiences/${experienceId}`)).body.planSteps.length, 2, "nothing changed");
  });

  test("the media step only picks photos: titles and texts stay as written", async () => {
    const { status, body } = await saveMedia([
      { title: "Başlığı değiştirme denemesi", text: "olmaz", photoUrl: COVER },
      { title: "Koyda yüzme molası", text: null, photoUrl: FOREIGN },
      { title: "Fazladan adım", text: null, photoUrl: SECOND },
    ]);
    assert.equal(status, 200, JSON.stringify(body));
    assert.deepEqual(body.planSteps, [
      { title: "İskelede buluşma", text: "Kaptanla tanışırız.", photoUrl: COVER },
      { title: "Koyda yüzme molası", text: null, photoUrl: null },
    ]);
    assert.deepEqual(body.highlights, ["İskelede buluşma", "Koyda yüzme molası"]);
  });

  test("deleting a photo clears it from the step that used it", async () => {
    await saveMedia([{ title: "x", photoUrl: SECOND }, { title: "y", photoUrl: COVER }]);
    const { status, body } = await call("DELETE", `/experiences/${experienceId}/photos`, { url: SECOND });
    assert.equal(status, 200, JSON.stringify(body));
    assert.deepEqual(body.planSteps.map((s: { photoUrl: string | null }) => s.photoUrl), [null, COVER]);
    assert.deepEqual(body.photoUrls, []);
  });

  test("a screen that only knows the old list keeps texts and photos of the steps it kept", async () => {
    const { status, body } = await saveTexts({ highlights: ["Koyda yüzme molası", "Yeni madde"] });
    assert.equal(status, 200, JSON.stringify(body));
    assert.deepEqual(body.planSteps, [
      { title: "Koyda yüzme molası", text: null, photoUrl: COVER },
      { title: "Yeni madde", text: null, photoUrl: null },
    ]);
  });

  test("another captain cannot write the steps; visitors see them once the experience is live", async () => {
    const other = await call("PUT", `/experiences/${experienceId}/steps/TITLE_DESCRIPTION`, { ...texts, highlights: ["Ele geçirildi"], planSteps: [{ title: "Ele geçirildi" }] }, strangerId);
    assert.equal(other.status, 404, JSON.stringify(other.body));
    assert.equal((await call("GET", `/public/experiences/${experienceId}`, undefined, "")).status, 404, "a draft is not public");
    await prisma.experience.update({ where: { id: experienceId }, data: { status: "ACTIVE" } });
    const { status, body } = await call("GET", `/public/experiences/${experienceId}`, undefined, "");
    assert.equal(status, 200, JSON.stringify(body));
    assert.deepEqual(body.planSteps.map((s: { title: string }) => s.title), ["Koyda yüzme molası", "Yeni madde"]);
    assert.ok(!JSON.stringify(body).includes("Ele geçirildi"));
  });
});
