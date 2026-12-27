import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";

/**
 * Istanbul boats: the captain's first answer on "Yeni tekne" (`market`), the
 * Istanbul profile endpoint with its mirrors into the usual places, and the
 * extra check before a listing goes to review. Real routes and service;
 * the boat repository is an in-memory stand-in.
 */

const db = await import("@ahoy/database");

type Stubbed = Record<string, (...args: never[]) => unknown>;
const stub = (target: unknown) => target as Stubbed;

const ALL_STEPS = [
  "LISTING_MODEL",
  "BOAT_TYPE_FEATURES",
  "AMENITIES",
  "LOCATION",
  "DESCRIPTION_RULES",
  "PHOTOS",
  "PRICING",
  "DOCUMENTS",
];

interface FakeBoat {
  id: string;
  ownerId: string;
  status: string;
  rules: Record<string, string | boolean | number | null>;
  features: Map<string, string | null>;
  listingModels: string[];
  approvalType: string;
  completedSteps: string[];
  ready: boolean;
  photos: number;
  pricing: number;
  prices: Array<{ listingModelKey: string; price: number }>;
}

/** The "Fiyat" step's fields as the lookup tables describe them for hourly boats. */
const pricingField = (key: string, sortOrder: number) => ({
  id: `f_${key}`,
  key,
  label: key,
  type: "booking_rule",
  sectionKey: "booking_rules_and_pricing",
  sourceSection: "BOOKING",
  sortOrder,
  sourceRow: sortOrder,
  canBeExtra: false,
  amenityCategoryKey: null,
  inclusions: [{ id: `i_${key}`, fieldId: `f_${key}`, packageKey: "seahub_hourly", included: true, note: null }],
});
const PRICING_FIELDS = [
  pricingField("cancellation_policy", 110),
  pricingField("min_rental_duration", 116),
  pricingField("services_dj_photoshoot_decoration_birthday_laser_show_etc", 128),
];

const CAPTAIN = { id: "c0000000-0000-4000-8000-000000000001", email: "kaptan@example.com" };
const OTHER = { id: "c0000000-0000-4000-8000-000000000002", email: "baska@example.com" };

let boats: Map<string, FakeBoat>;
let knownKeys: Set<string>;
let nextId = 0;

function boatState(b: FakeBoat) {
  return {
    id: b.id,
    ownerId: b.ownerId,
    status: b.status,
    title: null,
    approvalType: b.approvalType,
    structuredRules: { ...b.rules },
    listingModelKeys: [...b.listingModels],
    features: [...b.features].map(([key, value]) => ({ key, value })),
    progress: { isReadyForReview: b.ready, completedSteps: [...b.completedSteps], currentStep: "LISTING_MODEL", activeStep: "LISTING_MODEL" },
    photos: Array.from({ length: b.photos }, (_, i) => ({ id: `ph${i}` })),
    pricing: Array.from({ length: b.pricing }, () => ({ listingModelKey: "hourly", price: 100 })),
  };
}

let app: FastifyInstance;
let token: string;
let otherToken: string;

before(async () => {
  const { buildApp } = await import("../src/app.ts");
  app = await buildApp();
  await app.ready();
  token = app.jwt.sign({ sub: CAPTAIN.id, role: "OWNER" });
  otherToken = app.jwt.sign({ sub: OTHER.id, role: "OWNER" });
});
after(async () => {
  await app?.close();
});

beforeEach(() => {
  boats = new Map();
  knownKeys = new Set(["hourly", "country", "region", "city", "marina", "latitude", "longitude", "address", "google_place_id"]);

  stub(db.prisma.systemSetting).findUnique = async () => null;
  stub(db.prisma.profile).findUnique = async () => null;

  const auth = stub(db.authRepository);
  auth.findById = async (id: never) => {
    const known = [CAPTAIN, OTHER].find((c) => c.id === (id as string));
    return known ? { ...known, fullName: "Kemal Reis", role: "OWNER", passwordHash: null, suspendedAt: null } : null;
  };

  stub(db.onboardingLookupRepository).countByKeys = async (_model: never, keys: never) =>
    (keys as string[]).filter((k) => knownKeys.has(k)).length;

  const repo = stub(db.boatRepository);
  const get = (id: never) => boats.get(id as string)!;
  repo.getOwnership = async (id: never) => {
    const b = boats.get(id as string);
    return b ? { id: b.id, ownerId: b.ownerId, status: b.status } : null;
  };
  repo.getState = async (id: never) => {
    const b = boats.get(id as string);
    return b ? boatState(b) : null;
  };
  repo.createDraft = async (ownerId: never) => {
    const b: FakeBoat = {
      id: `boat${++nextId}`,
      ownerId: ownerId as string,
      status: "DRAFT",
      rules: {},
      features: new Map(),
      listingModels: [],
      approvalType: "MANUAL",
      completedSteps: [],
      ready: false,
      photos: 0,
      pricing: 0,
      prices: [],
    };
    boats.set(b.id, b);
    return boatState(b);
  };
  repo.mergeStructuredRules = async (id: never, patch: never) => {
    Object.assign(get(id).rules, patch as object);
  };
  repo.replaceListingModels = async (id: never, keys: never, approval: never) => {
    get(id).listingModels = keys as string[];
    get(id).approvalType = approval as string;
  };
  repo.getCompletedSteps = async (id: never) => [...get(id).completedSteps];
  repo.updateProgress = async (id: never, progress: never) => {
    const p = progress as { completedSteps: string[]; isReadyForReview: boolean };
    get(id).completedSteps = [...p.completedSteps];
    get(id).ready = p.isReadyForReview;
  };
  repo.upsertFeatureValues = async (id: never, features: never) => {
    for (const f of features as Array<{ key: string; value?: string | null }>) get(id).features.set(f.key, f.value ?? null);
  };
  repo.getListingModelKeys = async (id: never) => [...get(id).listingModels];
  repo.replacePricing = async (id: never, pricing: never) => {
    get(id).prices = pricing as FakeBoat["prices"];
    get(id).pricing = get(id).prices.length;
  };
  stub(db.onboardingLookupRepository).getAllFields = async () => PRICING_FIELDS;
  repo.markSubmitted = async (id: never) => {
    get(id).status = "PENDING_REVIEW";
  };
});

let ip = 0;
const call = (method: "GET" | "POST" | "PUT", url: string, opts: { token?: string; payload?: unknown } = {}) =>
  app.inject({
    method,
    url,
    payload: opts.payload as object | undefined,
    headers: opts.token ? { authorization: `Bearer ${opts.token}` } : {},
    remoteAddress: `10.8.0.${++ip % 250}`,
  });

async function newBoat(market?: string) {
  const res = await call("POST", "/api/v1/boats", { token, payload: market ? { market } : undefined });
  assert.equal(res.statusCode, 201, res.body);
  return res.json() as ReturnType<typeof boatState>;
}
const save = (id: string, payload: unknown, as = token) =>
  call("PUT", `/api/v1/boats/${id}/istanbul-profile`, { token: as, payload });
const profileOf = (id: string) => JSON.parse(boats.get(id)!.rules.istanbul_profile as string);

const FULL = {
  ports: ["kuleli"],
  schedule: { startTime: "09:00", endTime: "23:00", minHours: 2, specialDayMinHours: 4 },
  capacity: { dining: 10 },
  conditions: {
    alcohol: "yes",
    outside_alcohol: "no",
    outside_food: "paid",
    tea_coffee: "yes",
    kitchen: "no",
    barbecue: "no",
    pets: "no",
    smoking: "no",
    music: "yes",
  },
  payment: { remainingMethods: ["cash", "transfer"], depositType: "percent_20", cancellationPolicy: "flexible" },
};

/* ------------------------------ Create ------------------------------ */

test("a boat created without a market is a plain draft, as before", async () => {
  const noBody = await newBoat();
  assert.deepEqual(boats.get(noBody.id)!.rules, {});
  assert.deepEqual(boats.get(noBody.id)!.listingModels, []);
  assert.deepEqual(boats.get(noBody.id)!.completedSteps, []);

  const empty = await call("POST", "/api/v1/boats", { token, payload: {} });
  assert.equal(empty.statusCode, 201, empty.body);
  assert.deepEqual(boats.get(empty.json().id)!.rules, {});
});

test("an Ege/Akdeniz boat records the answer and keeps the general flow", async () => {
  const boat = await newBoat("coastal");
  assert.deepEqual(boat.structuredRules, { market: "coastal" });
  assert.deepEqual(boats.get(boat.id)!.listingModels, [], "the captain still picks the rental model");
  assert.deepEqual(boats.get(boat.id)!.completedSteps, []);
});

test("an Istanbul boat is hourly from the start", async () => {
  const boat = await newBoat("istanbul");
  assert.deepEqual(boat.structuredRules, { market: "istanbul" });
  assert.deepEqual(boat.listingModelKeys, ["hourly"]);
  assert.deepEqual(boat.progress.completedSteps, ["LISTING_MODEL"]);
  assert.equal(boats.get(boat.id)!.approvalType, "MANUAL");
});

test("an unknown market is refused and no boat is created", async () => {
  const res = await call("POST", "/api/v1/boats", { token, payload: { market: "antalya" } });
  assert.equal(res.statusCode, 400, res.body);
  assert.equal(boats.size, 0);
  assert.equal((await call("POST", "/api/v1/boats", { payload: { market: "istanbul" } })).statusCode, 401);
});

test("no Istanbul draft is left behind when the hourly model is not set up", async () => {
  knownKeys.delete("hourly");
  const res = await call("POST", "/api/v1/boats", { token, payload: { market: "istanbul" } });
  assert.equal(res.statusCode, 400, res.body);
  assert.equal(boats.size, 0);
});

/* ------------------------------ Profile ----------------------------- */

test("the port section sets the boat's location; one port only", async () => {
  const boat = await newBoat("istanbul");
  const res = await save(boat.id, { ports: ["bebek"] });
  assert.equal(res.statusCode, 200, res.body);

  const stored = boats.get(boat.id)!;
  assert.deepEqual(profileOf(boat.id), { ports: ["bebek"] });
  assert.equal(stored.features.get("city"), "İstanbul");
  assert.equal(stored.features.get("country"), "Türkiye");
  assert.equal(stored.features.get("marina"), "Bebek");
  assert.ok(Number(stored.features.get("latitude")) > 41 && Number(stored.features.get("latitude")) < 41.2);
  assert.ok(Number(stored.features.get("longitude")) > 29 && Number(stored.features.get("longitude")) < 29.1);
  assert.equal(stored.features.get("google_place_id"), null);
  assert.ok(stored.completedSteps.includes("LOCATION"));
  assert.equal(stored.rules.market, "istanbul", "the market answer survives every save");

  // Choosing another port moves the pin.
  assert.equal((await save(boat.id, { ports: ["kuleli"] })).statusCode, 200);
  assert.equal(stored.features.get("marina"), "Kuleli");
  assert.deepEqual(profileOf(boat.id).ports, ["kuleli"]);

  // The captain picks a single port.
  const two = await save(boat.id, { ports: ["bebek", "kuleli"] });
  assert.equal(two.statusCode, 400, two.body);
  assert.match(two.json().message, /Kalkış limanı için en fazla 1 seçim/);
  assert.deepEqual(profileOf(boat.id).ports, ["kuleli"]);
});

test("a draft from the first version with several ports still opens and can be fixed", async () => {
  const boat = await newBoat("istanbul");
  const stored = boats.get(boat.id)!;
  stored.rules.istanbul_profile = JSON.stringify({ ports: ["bebek", "arnavutkoy", "kuleli"], swim: { enabled: true, areas: ["Riva"] } });

  // Another section saves without touching the old list.
  assert.equal((await save(boat.id, { schedule: FULL.schedule })).statusCode, 200);
  assert.deepEqual(profileOf(boat.id).ports, ["bebek", "arnavutkoy", "kuleli"]);
  assert.equal((await save(boat.id, { ports: ["arnavutkoy"] })).statusCode, 200);
  assert.deepEqual(profileOf(boat.id).ports, ["arnavutkoy"]);

  // The swim tour screen is gone: the section is ignored when an older panel build sends it.
  assert.equal((await save(boat.id, { swim: { enabled: false, areas: [] } })).statusCode, 200);
  assert.deepEqual(profileOf(boat.id).swim, { enabled: true, areas: ["Riva"], }, "stored value untouched");
});

test("ports still save on a database without the Google place id definition", async () => {
  knownKeys.delete("google_place_id");
  const boat = await newBoat("istanbul");
  const res = await save(boat.id, { ports: ["bebek"] });
  assert.equal(res.statusCode, 200, res.body);
  const stored = boats.get(boat.id)!;
  assert.equal(stored.features.get("marina"), "Bebek");
  assert.ok(!stored.features.has("google_place_id"));
  assert.ok(stored.completedSteps.includes("LOCATION"));

  // The coordinates are not optional: without them the port cannot become the location.
  knownKeys.delete("latitude");
  assert.equal((await save(boat.id, { ports: ["kuleli"] })).statusCode, 400);
});

test("sections are saved one at a time and do not erase each other", async () => {
  const boat = await newBoat("istanbul");
  assert.equal((await save(boat.id, { ports: FULL.ports })).statusCode, 200);
  assert.equal((await save(boat.id, { schedule: FULL.schedule, capacity: FULL.capacity })).statusCode, 200);
  assert.equal((await save(boat.id, { conditions: FULL.conditions })).statusCode, 200);

  const stored = profileOf(boat.id);
  assert.deepEqual(stored.ports, FULL.ports);
  assert.deepEqual(stored.schedule, FULL.schedule);
  assert.deepEqual(stored.capacity, FULL.capacity);
  assert.deepEqual(stored.conditions, FULL.conditions);
  assert.equal(boats.get(boat.id)!.rules.min_rental_duration, "2 saat");

  // A section sent again replaces the stored one as a whole.
  assert.equal((await save(boat.id, { conditions: { alcohol: "no" } })).statusCode, 200);
  assert.deepEqual(profileOf(boat.id).conditions, { alcohol: "no" });
  assert.deepEqual(profileOf(boat.id).ports, FULL.ports);
});

test("condition answers reach the rule keys the listing page already reads", async () => {
  const boat = await newBoat("istanbul");
  assert.equal((await save(boat.id, { conditions: FULL.conditions })).statusCode, 200);
  const rules = boats.get(boat.id)!.rules;
  assert.equal(rules.alcohol_allowed, true);
  assert.equal(rules.outside_food_drink_allowed, true, "allowed for a fee is still allowed");
  assert.equal(rules.pets_not_allowed, true);
  assert.equal(rules.smoking_outdoor_only, false);
  assert.equal(rules.music_system_allowed, true);
  assert.deepEqual(profileOf(boat.id).conditions, FULL.conditions);
});

test("menus, packages and extras are stored with their price unit", async () => {
  const boat = await newBoat("istanbul");
  const offers = {
    menus: [{ id: "m1", name: "Balık menü", description: "Meze, levrek, tatlı", price: 2500, unit: "person" }],
    packages: [{ id: "p1", name: "Evlilik teklifi", description: "", price: 15000, unit: "booking" }],
    extras: [{ id: "e1", name: "DJ", description: "", price: 3000, unit: "hour" }],
  };
  const res = await save(boat.id, offers);
  assert.equal(res.statusCode, 200, res.body);
  assert.deepEqual(profileOf(boat.id), offers);
  assert.equal(
    boats.get(boat.id)!.rules.services_dj_photoshoot_decoration_birthday_laser_show_etc,
    "Balık menü, Evlilik teklifi, DJ",
    "the listing's services line is written from the lists"
  );
  assert.equal((await save(boat.id, { menus: [] })).statusCode, 200);
  assert.deepEqual(profileOf(boat.id).menus, []);
  assert.equal(profileOf(boat.id).extras.length, 1);
  assert.equal(boats.get(boat.id)!.rules.services_dj_photoshoot_decoration_birthday_laser_show_etc, "Evlilik teklifi, DJ");
  assert.equal((await save(boat.id, { packages: [], extras: [] })).statusCode, 200);
  assert.equal(boats.get(boat.id)!.rules.services_dj_photoshoot_decoration_birthday_laser_show_etc, null);
});

test("the price step neither asks for nor overwrites what the Istanbul screens own", async () => {
  const price = (id: string, bookingFields: Record<string, unknown>) =>
    call("PUT", `/api/v1/boats/${id}/pricing`, {
      token,
      payload: { pricing: [{ listingModelKey: "hourly", price: 12000, currency: "TRY" }], bookingFields },
    });

  const boat = await newBoat("istanbul");
  assert.equal((await save(boat.id, { schedule: FULL.schedule })).statusCode, 200);
  assert.equal((await save(boat.id, { extras: [{ id: "e1", name: "DJ", description: "", price: 3000, unit: "hour" }] })).statusCode, 200);

  assert.equal((await save(boat.id, { payment: FULL.payment })).statusCode, 200);

  // Nothing the Istanbul screens own is required here any more.
  assert.equal((await price(boat.id, {})).statusCode, 200);

  // An older panel build may still send the keys, empty or with its own values: the stored ones stay.
  const ok = await price(boat.id, {
    cancellation_policy: "",
    deposit_type_payment_before: "other",
    min_rental_duration: "",
    services_dj_photoshoot_decoration_birthday_laser_show_etc: "",
  });
  assert.equal(ok.statusCode, 200, ok.body);
  const rules = boats.get(boat.id)!.rules;
  assert.equal(rules.cancellation_policy, "flexible");
  assert.equal(rules.deposit_type_payment_before, "percent_20");
  assert.equal(rules.min_rental_duration, "2 saat");
  assert.equal(rules.services_dj_photoshoot_decoration_birthday_laser_show_etc, "DJ");
  assert.deepEqual(boats.get(boat.id)!.prices, [{ listingModelKey: "hourly", price: 12000, currency: "TRY" }]);

  // The general flow is unchanged: both fields are asked on the price step and stored from it.
  const coastal = await newBoat("coastal");
  boats.get(coastal.id)!.listingModels = ["hourly"];
  const refused = await price(coastal.id, { cancellation_policy: "Esnek" });
  assert.equal(refused.statusCode, 400);
  assert.deepEqual(
    refused.json().fields.map((f: { field: string }) => f.field).sort(),
    ["min_rental_duration", "services_dj_photoshoot_decoration_birthday_laser_show_etc"]
  );
  const stored = await price(coastal.id, {
    cancellation_policy: "Esnek",
    min_rental_duration: "3 saat",
    services_dj_photoshoot_decoration_birthday_laser_show_etc: "DJ talep üzerine",
  });
  assert.equal(stored.statusCode, 200, stored.body);
  assert.equal(boats.get(coastal.id)!.rules.min_rental_duration, "3 saat");
  assert.equal(boats.get(coastal.id)!.rules.services_dj_photoshoot_decoration_birthday_laser_show_etc, "DJ talep üzerine");
});

test("bad values are refused and nothing is written", async () => {
  const boat = await newBoat("istanbul");
  const bad: unknown[] = [
    { ports: [] },
    { ports: ["gocek"] },
    { ports: ["bebek", "kuleli"] },
    { schedule: { startTime: "25:00", endTime: "23:00", minHours: 2 } },
    { schedule: { startTime: "09:00", endTime: "23:00", minHours: 0 } },
    { conditions: { alcohol: "maybe" } },
    { payment: { ...FULL.payment, remainingMethods: [] } },
    { payment: { ...FULL.payment, remainingMethods: ["crypto"] } },
    { payment: { remainingMethods: ["cash"] } },
    { payment: { ...FULL.payment, depositType: "other" } },
    { payment: { ...FULL.payment, cancellationPolicy: "48 saat" } },
    { menus: [{ id: "m1", name: "B", price: 100, unit: "person" }] },
    { extras: [{ id: "e1", name: "DJ", price: -5, unit: "hour" }] },
    { extras: [{ id: "e1", name: "DJ", price: 100, unit: "day" }] },
  ];
  for (const payload of bad) {
    const res = await save(boat.id, payload);
    assert.equal(res.statusCode, 400, `${JSON.stringify(payload)} → ${res.statusCode} ${res.body}`);
  }
  assert.deepEqual(boats.get(boat.id)!.rules, { market: "istanbul" });
});

test("only the owner can save, and only on an Istanbul boat", async () => {
  const istanbul = await newBoat("istanbul");
  assert.equal((await save(istanbul.id, { ports: ["bebek"] }, otherToken)).statusCode, 403);
  assert.equal((await call("PUT", `/api/v1/boats/${istanbul.id}/istanbul-profile`, { payload: { ports: ["bebek"] } })).statusCode, 401);
  assert.equal((await save("no-such-boat", { ports: ["bebek"] })).statusCode, 404);

  for (const market of ["coastal", undefined]) {
    const other = await newBoat(market);
    const res = await save(other.id, { ports: ["bebek"] });
    assert.equal(res.statusCode, 400, res.body);
    assert.equal(boats.get(other.id)!.rules.istanbul_profile, undefined);
    assert.equal(boats.get(other.id)!.features.size, 0);
  }
});

/* ------------------------------ Submit ------------------------------ */

test("an Istanbul listing cannot go to review with sections missing", async () => {
  const boat = await newBoat("istanbul");
  const stored = boats.get(boat.id)!;
  Object.assign(stored, { completedSteps: [...ALL_STEPS], ready: true, photos: 5, pricing: 1 });

  await save(boat.id, { ports: FULL.ports });
  stored.ready = true; // the fake recomputes readiness; the general steps are done
  const early = await call("POST", `/api/v1/boats/${boat.id}/submit`, { token });
  assert.equal(early.statusCode, 400, early.body);
  assert.match(early.json().message, /Tur düzeni/);
  assert.match(early.json().message, /Rezervasyon ve ödeme/);
  assert.doesNotMatch(early.json().message, /Kalkış limanı/);
  assert.doesNotMatch(early.json().message, /Yüzme/, "the swim tour is no longer asked");
  assert.equal(stored.status, "DRAFT");

  assert.equal((await save(boat.id, FULL)).statusCode, 200);
  stored.ready = true;
  const done = await call("POST", `/api/v1/boats/${boat.id}/submit`, { token });
  assert.equal(done.statusCode, 200, done.body);
  assert.equal(stored.status, "PENDING_REVIEW");
});

test("an Istanbul listing needs five photos to go to review", async () => {
  const boat = await newBoat("istanbul");
  const stored = boats.get(boat.id)!;
  assert.equal((await save(boat.id, FULL)).statusCode, 200);
  Object.assign(stored, { completedSteps: [...ALL_STEPS], ready: true, photos: 4, pricing: 1 });
  const few = await call("POST", `/api/v1/boats/${boat.id}/submit`, { token });
  assert.equal(few.statusCode, 400, few.body);
  assert.match(few.json().message, /en az 5 fotoğraf/);
  assert.equal(stored.status, "DRAFT");
  stored.photos = 5;
  assert.equal((await call("POST", `/api/v1/boats/${boat.id}/submit`, { token })).statusCode, 200);
});

test("the payment section writes the prepayment share and the cancellation policy to their rule keys", async () => {
  const boat = await newBoat("istanbul");
  const res = await save(boat.id, { payment: { remainingMethods: ["card"], depositType: "percent_20", cancellationPolicy: "strict" } });
  assert.equal(res.statusCode, 200, res.body);
  const stored = boats.get(boat.id)!;
  assert.equal(stored.rules.deposit_type_payment_before, "percent_20", "the key the checkout reads");
  assert.equal(stored.rules.cancellation_policy, "strict");
  assert.deepEqual(profileOf(boat.id).payment, { remainingMethods: ["card"] }, "the profile keeps only the payment methods");
});

test("full payment to Ahoy Boat needs no on-board payment method", async () => {
  const boat = await newBoat("istanbul");
  const res = await save(boat.id, { payment: { remainingMethods: [], depositType: "full", cancellationPolicy: "flexible" } });
  assert.equal(res.statusCode, 200, res.body);
  assert.equal(boats.get(boat.id)!.rules.deposit_type_payment_before, "full");
  assert.deepEqual(profileOf(boat.id).payment, { remainingMethods: [] });
});

test("only the two payment choices are accepted, and 20/80 needs an on-board method", async () => {
  const boat = await newBoat("istanbul");
  const fifty = await save(boat.id, { payment: { remainingMethods: ["cash"], depositType: "percent_50", cancellationPolicy: "flexible" } });
  assert.equal(fifty.statusCode, 400, fifty.body);
  const noMethod = await save(boat.id, { payment: { remainingMethods: [], depositType: "percent_20", cancellationPolicy: "flexible" } });
  assert.equal(noMethod.statusCode, 400, noMethod.body);
  assert.match(noMethod.body, /En az bir ödeme yolu seç/);
  assert.equal(boats.get(boat.id)!.rules.deposit_type_payment_before, undefined, "nothing written");
});

test("the cabin answer alone does not count as the conditions screen", async () => {
  const boat = await newBoat("istanbul");
  const stored = boats.get(boat.id)!;
  // The features step (Kabin + Tuvalet) saves only this answer.
  assert.equal((await save(boat.id, { ...FULL, conditions: { cabins: "no" } })).statusCode, 200);
  Object.assign(stored, { completedSteps: [...ALL_STEPS], ready: true, photos: 5, pricing: 1 });
  const early = await call("POST", `/api/v1/boats/${boat.id}/submit`, { token });
  assert.equal(early.statusCode, 400, early.body);
  assert.equal(early.json().message, "Eksik bölümler: Tekne koşulları");

  assert.equal((await save(boat.id, { conditions: { ...FULL.conditions, cabins: "no" } })).statusCode, 200);
  assert.equal(profileOf(boat.id).conditions.cabins, "no", "the cabin answer is kept");
  stored.ready = true;
  assert.equal((await call("POST", `/api/v1/boats/${boat.id}/submit`, { token })).statusCode, 200);
});

test("a draft whose payment section predates the two answers is asked for them", async () => {
  const boat = await newBoat("istanbul");
  const stored = boats.get(boat.id)!;
  assert.equal((await save(boat.id, { ports: FULL.ports, schedule: FULL.schedule, conditions: FULL.conditions })).statusCode, 200);
  // Saved by the first version of the payment screen: methods only.
  stored.rules.istanbul_profile = JSON.stringify({ ...profileOf(boat.id), payment: { remainingMethods: ["cash"] } });
  Object.assign(stored, { completedSteps: [...ALL_STEPS], ready: true, photos: 5, pricing: 1 });

  const early = await call("POST", `/api/v1/boats/${boat.id}/submit`, { token });
  assert.equal(early.statusCode, 400, early.body);
  assert.equal(early.json().message, "Eksik bölümler: Rezervasyon ve ödeme");

  assert.equal((await save(boat.id, { payment: FULL.payment })).statusCode, 200);
  stored.ready = true;
  assert.equal((await call("POST", `/api/v1/boats/${boat.id}/submit`, { token })).statusCode, 200);
});

test("a boat from the general flow is not asked for Istanbul sections", async () => {
  const boat = await newBoat("coastal");
  Object.assign(boats.get(boat.id)!, { ready: true, photos: 1, pricing: 1 });
  const res = await call("POST", `/api/v1/boats/${boat.id}/submit`, { token });
  assert.equal(res.statusCode, 200, res.body);
});

test("AI listing text: only the boat's owner may ask, and it is off without an Anthropic key", async () => {
  const istanbul = await newBoat("istanbul");
  const write = (as: string) => call("POST", `/api/v1/boats/${istanbul.id}/listing-text`, { token: as, payload: {} });
  assert.equal((await write(otherToken)).statusCode, 403);
  assert.equal((await call("POST", `/api/v1/boats/${istanbul.id}/listing-text`, { payload: {} })).statusCode, 401);
  const off = await write(token);
  assert.equal(off.statusCode, 503);
  assert.match(off.json().message, /kapalı/);
});
