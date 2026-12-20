"use client";

/**
 * İstanbul teknelerine özel sihirbaz ekranları: kalkış limanları, tur düzeni, yüzme
 * turu, tekne koşulları, menü / paket / ekstralar, ödeme ve rezervasyon.
 * Hepsi `api.updateIstanbulProfile` ile, yalnız kendi bölümünü kaydeder.
 */

import {
  Alert,
  Button,
  cn,
  Field,
  FontAwesomeIcon,
  faArrowRight,
  faBolt,
  faCheck,
  faPenToSquare,
  faPlus,
  faStar,
  faTrash,
  faUserCheck,
  faXmark,
  Input,
  Select,
  Textarea,
} from "@ahoy/ui";
import {
  ISTANBUL_CONDITIONS,
  ISTANBUL_HARBOURS,
  ISTANBUL_LIMITS,
  ISTANBUL_OFFER_UNIT_LABELS,
  ISTANBUL_OFFER_UNIT_SHORT,
  ISTANBUL_OFFER_UNITS,
  ISTANBUL_PAYMENT_METHOD_LABELS,
  ISTANBUL_PAYMENT_METHODS,
  ISTANBUL_SHORE_LABELS,
  ISTANBUL_SWIM_AREAS,
  getIstanbulHarbour,
  istanbulWorkingHours,
  readIstanbulProfile,
  type IstanbulConditionAnswer,
  type IstanbulOffer,
  type IstanbulOfferKind,
  type IstanbulOfferUnit,
  type IstanbulPaymentMethod,
  type IstanbulProfile,
  type IstanbulShore,
} from "@ahoy/shared";
import { useMemo, useState, type ReactNode } from "react";
import { api } from "../api";
import type { SerializedBoat } from "../types";
import { useStepSaver } from "../validation-errors";
import {
  ChoiceTiles,
  CounterRow,
  SectionTitle,
  SubStepTabs,
  TileCheck,
  ToggleTile,
  WizardBackButton,
  WizardFooterBar,
  WizardHeading,
  tileClass,
} from "./focus";
import { NumberStepper } from "./NumberStepper";
import { StepValidationAlert } from "./step-validation-alert";
import { TimePicker } from "./TimePicker";

export interface IstanbulScreenProps {
  boat: SerializedBoat;
  onSaved: (boat: SerializedBoat) => void;
  goBack: () => void;
}

/* ------------------------------------------------------------------ */
/* Ortak parçalar                                                      */
/* ------------------------------------------------------------------ */

function Screen({
  title,
  description,
  children,
  goBack,
  busy,
  disabled,
  onSave,
  saveLabel = "Kaydet ve ilerle",
  fieldErrors,
  errorSummary,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  goBack: () => void;
  busy: boolean;
  disabled?: boolean;
  onSave: () => void;
  saveLabel?: string;
  fieldErrors: Record<string, string>;
  errorSummary: string | null;
}) {
  return (
    <div>
      <WizardHeading title={title} description={description} />
      <div className="space-y-10">
        <StepValidationAlert fieldErrors={fieldErrors} errorSummary={errorSummary} />
        {children}
      </div>
      <WizardFooterBar>
        <WizardBackButton onClick={goBack} />
        <Button size="lg" disabled={busy || disabled} onClick={onSave}>
          {busy ? (
            "Kaydediliyor…"
          ) : (
            <>
              {saveLabel}
              <FontAwesomeIcon icon={faArrowRight} className="text-[14px]" aria-hidden />
            </>
          )}
        </Button>
      </WizardFooterBar>
    </div>
  );
}

const toNumber = (value: string): number | null => {
  const n = Number(value.replace(",", "."));
  return value.trim() !== "" && Number.isFinite(n) ? n : null;
};

const numText = (value: number | null | undefined) => (value == null ? "" : String(value));

/** "₺" ekli fiyat girişi. */
function PriceInput({
  value,
  onChange,
  placeholder = "0",
  ariaLabel,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  error?: boolean;
}) {
  return (
    <div className="relative w-full max-w-[220px]">
      <Input
        type="number"
        inputMode="decimal"
        min={0}
        value={value}
        error={error}
        aria-label={ariaLabel}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="pr-10 font-semibold"
      />
      <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[15px] font-semibold text-gray-400">
        ₺
      </span>
    </div>
  );
}

const formatPrice = (price: number) => `₺${price.toLocaleString("tr-TR")}`;

/* ------------------------------------------------------------------ */
/* 1. Kalkış limanları                                                 */
/* ------------------------------------------------------------------ */

const SHORE_ORDER: IstanbulShore[] = ["bosphorus_europe", "bosphorus_asia", "golden_horn", "marmara"];

export function IstanbulPortsScreen({ boat, onSaved, goBack }: IstanbulScreenProps) {
  const profile = useMemo(() => readIstanbulProfile(boat.structuredRules), [boat.structuredRules]);
  const [ports, setPorts] = useState<string[]>(profile.ports ?? []);
  const { busy, fieldErrors, errorSummary, run } = useStepSaver(onSaved);
  const full = ports.length >= ISTANBUL_LIMITS.ports;

  function toggle(slug: string) {
    setPorts((prev) => (prev.includes(slug) ? prev.filter((p) => p !== slug) : full ? prev : [...prev, slug]));
  }

  return (
    <Screen
      title="Teknen hangi limanlardan kalkıyor?"
      description="Misafiri alabildiğin bütün iskeleleri seç. Misafir rezervasyon yaparken bunlardan birini seçer."
      goBack={goBack}
      busy={busy}
      disabled={ports.length === 0}
      onSave={() => run(() => api.updateIstanbulProfile(boat.id, { ports }))}
      fieldErrors={fieldErrors}
      errorSummary={errorSummary}
    >
      {ports.length > 0 ? (
        <section className="rounded-2xl bg-cream/70 p-5">
          <p className="text-[14px] font-semibold text-ink">
            Seçtiğin limanlar <span className="font-medium text-gray-500">({ports.length}/{ISTANBUL_LIMITS.ports})</span>
          </p>
          <p className="mt-1 text-[13.5px] leading-relaxed text-gray-500">
            Yıldızlı olan ana limanın: ilanın haritada ve aramalarda orada görünür.
          </p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {ports.map((slug, i) => {
              const harbour = getIstanbulHarbour(slug);
              if (!harbour) return null;
              const home = i === 0;
              return (
                <li
                  key={slug}
                  className={cn(
                    "inline-flex h-10 items-center gap-1 rounded-full border bg-white pl-1.5 pr-1 text-[14px] font-semibold",
                    home ? "border-brand-500 text-brand-600" : "border-gray-200 text-ink"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setPorts((prev) => [slug, ...prev.filter((p) => p !== slug)])}
                    disabled={home}
                    title={home ? "Ana liman" : "Ana liman yap"}
                    aria-label={home ? `${harbour.name}: ana liman` : `${harbour.name} limanını ana liman yap`}
                    className={cn(
                      "grid h-7 w-7 place-items-center rounded-full transition",
                      home ? "bg-brand-500 text-white" : "text-gray-300 hover:bg-gray-100 hover:text-gray-500"
                    )}
                  >
                    <FontAwesomeIcon icon={faStar} className="text-[11px]" aria-hidden />
                  </button>
                  <span className="px-1">{harbour.name}</span>
                  <button
                    type="button"
                    onClick={() => toggle(slug)}
                    aria-label={`${harbour.name} limanını kaldır`}
                    className="grid h-7 w-7 place-items-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-ink"
                  >
                    <FontAwesomeIcon icon={faXmark} className="text-[12px]" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {SHORE_ORDER.map((shore) => (
        <section key={shore}>
          <SectionTitle>{ISTANBUL_SHORE_LABELS[shore]}</SectionTitle>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {ISTANBUL_HARBOURS.filter((h) => h.shore === shore).map((h) => {
              const on = ports.includes(h.slug);
              return (
                <button
                  key={h.slug}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  disabled={!on && full}
                  onClick={() => toggle(h.slug)}
                  className={cn(
                    tileClass(on),
                    "flex min-h-[64px] flex-col justify-center py-3 pl-4 pr-9 disabled:cursor-not-allowed disabled:opacity-45"
                  )}
                >
                  <span className="text-[15px] font-bold leading-snug">{h.name}</span>
                  <span className="text-[13px] font-normal text-gray-500">{h.district}</span>
                  <TileCheck on={on} />
                </button>
              );
            })}
          </div>
        </section>
      ))}

      <p className="text-[13.5px] leading-relaxed text-gray-500">
        Limanın listede yok mu? En yakın olanı seç ve gönderdikten sonra bize yaz; listeye ekleriz.
      </p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Tur düzeni                                                       */
/* ------------------------------------------------------------------ */

export function IstanbulScheduleScreen({ boat, onSaved, goBack }: IstanbulScreenProps) {
  const profile = useMemo(() => readIstanbulProfile(boat.structuredRules), [boat.structuredRules]);
  const totalCapacity = boat.features.find((f) => f.key === "capacity")?.value?.trim() || "";

  const [startTime, setStartTime] = useState(profile.schedule?.startTime ?? "09:00");
  const [endTime, setEndTime] = useState(profile.schedule?.endTime ?? "23:00");
  const [minHours, setMinHours] = useState(numText(profile.schedule?.minHours ?? 2));
  const [specialOn, setSpecialOn] = useState(profile.schedule?.specialDayMinHours != null);
  const [specialHours, setSpecialHours] = useState(numText(profile.schedule?.specialDayMinHours ?? 4));
  const [dining, setDining] = useState(numText(profile.capacity?.dining));
  const { busy, fieldErrors, errorSummary, run } = useStepSaver(onSaved);

  const open = istanbulWorkingHours(startTime, endTime);
  const overnight = endTime <= startTime;
  const min = toNumber(minHours);
  const tooLong = min != null && min > open;

  function save() {
    return api.updateIstanbulProfile(boat.id, {
      schedule: {
        startTime,
        endTime,
        minHours: min ?? 1,
        specialDayMinHours: specialOn ? toNumber(specialHours) : null,
      },
      capacity: { dining: toNumber(dining) },
    });
  }

  return (
    <Screen
      title="Turların nasıl işliyor?"
      description="Sabit saat dilimi yok: misafir, senin belirlediğin saatler içinde başlangıç saatini ve süreyi kendisi seçer."
      goBack={goBack}
      busy={busy}
      disabled={min == null || min < 1 || tooLong}
      onSave={() => run(save)}
      fieldErrors={fieldErrors}
      errorSummary={errorSummary}
    >
      <section>
        <SectionTitle hint="Günün ilk turunun başlayabileceği ve son turun biteceği saat.">
          Çalışma saatleri
        </SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-gray-200 p-4">
            <p className="mb-2 text-[13px] font-semibold text-gray-500">İlk tur en erken</p>
            <TimePicker value={startTime} onChange={setStartTime} ariaLabel="Başlangıç" />
          </div>
          <div className="rounded-2xl border border-gray-200 p-4">
            <p className="mb-2 text-[13px] font-semibold text-gray-500">Son tur en geç biter</p>
            <TimePicker value={endTime} onChange={setEndTime} ariaLabel="Bitiş" />
          </div>
        </div>
        <p className="mt-3 text-[14px] text-gray-500">
          Günde {String(open).replace(".", ",")} saat açıksın
          {overnight ? "; son tur ertesi gün biter." : "."}
        </p>
      </section>

      <section>
        <SectionTitle>Tur süresi</SectionTitle>
        <div className="divide-y divide-gray-200 border-y border-gray-200">
          <CounterRow
            label="En kısa tur"
            hint="Misafir bundan kısa bir tur ayırtamaz."
            required
            error={tooLong ? "En kısa tur, çalışma saatlerinden uzun olamaz." : undefined}
          >
            <div className="flex items-center gap-3">
              <NumberStepper value={minHours} onChange={setMinHours} min={1} max={ISTANBUL_LIMITS.maxHours} ariaLabel="En kısa tur (saat)" />
              <span className="w-9 text-[15px] text-gray-500">saat</span>
            </div>
          </CounterRow>
          <div className="py-5">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={specialOn}
                onChange={(e) => setSpecialOn(e.target.checked)}
                className="mt-1 h-5 w-5 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
              />
              <span>
                <span className="block text-[16px] font-medium text-ink">Özel günlerde en kısa tur farklı</span>
                <span className="mt-0.5 block text-[13px] text-gray-500">
                  Yılbaşı, bayram ve benzeri yoğun günler için.
                </span>
              </span>
            </label>
            {specialOn ? (
              <div className="mt-4 flex items-center gap-3 pl-8">
                <NumberStepper value={specialHours} onChange={setSpecialHours} min={1} max={ISTANBUL_LIMITS.maxHours} ariaLabel="Özel günlerde en kısa tur (saat)" />
                <span className="text-[15px] text-gray-500">saat</span>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <section>
        <SectionTitle optional>Yemekli kapasite</SectionTitle>
        <div className="divide-y divide-gray-200 border-y border-gray-200">
          <CounterRow
            label="Masada aynı anda yemek yiyebilecek kişi"
            hint={
              totalCapacity
                ? `Teknenin toplam kapasitesi ${totalCapacity} kişi. Yemekli turlarda sayı daha düşükse buraya yaz.`
                : "Yemekli turlarda sayı toplam kapasiteden düşükse buraya yaz."
            }
          >
            <NumberStepper value={dining} onChange={setDining} min={1} max={ISTANBUL_LIMITS.maxGuests} ariaLabel="Yemekli kapasite" />
          </CounterRow>
        </div>
      </section>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Yüzme turu                                                       */
/* ------------------------------------------------------------------ */

export function IstanbulSwimScreen({ boat, onSaved, goBack }: IstanbulScreenProps) {
  const profile = useMemo(() => readIstanbulProfile(boat.structuredRules), [boat.structuredRules]);
  const saved = profile.swim;
  const [enabled, setEnabled] = useState<"yes" | "no" | "">(saved ? (saved.enabled ? "yes" : "no") : "");
  const [areas, setAreas] = useState<string[]>(saved?.areas ?? []);
  const [custom, setCustom] = useState("");
  const [minHours, setMinHours] = useState(numText(saved?.minHours ?? 6));
  const [capacity, setCapacity] = useState(numText(saved?.capacity));
  const [price, setPrice] = useState(numText(saved?.hourlyPrice));
  const { busy, fieldErrors, errorSummary, run } = useStepSaver(onSaved);

  const known = ISTANBUL_SWIM_AREAS as readonly string[];
  const customAreas = areas.filter((a) => !known.includes(a));
  const full = areas.length >= ISTANBUL_LIMITS.swimAreas;

  function toggleArea(area: string) {
    setAreas((prev) => (prev.includes(area) ? prev.filter((a) => a !== area) : full ? prev : [...prev, area]));
  }

  function addCustom() {
    const name = custom.trim();
    if (name.length < 2 || full) return;
    if (!areas.some((a) => a.toLocaleLowerCase("tr") === name.toLocaleLowerCase("tr"))) {
      setAreas((prev) => [...prev, name]);
    }
    setCustom("");
  }

  function save() {
    if (enabled !== "yes") return api.updateIstanbulProfile(boat.id, { swim: { enabled: false, areas: [] } });
    return api.updateIstanbulProfile(boat.id, {
      swim: {
        enabled: true,
        areas,
        minHours: toNumber(minHours),
        capacity: toNumber(capacity),
        hourlyPrice: toNumber(price),
      },
    });
  }

  return (
    <Screen
      title="Yüzme turu yapıyor musun?"
      description="Yüzme turu, Boğaz'ın dışına ya da adalara gidip denize girilen uzun turdur. Misafir ilanında bunu ayrıca seçer."
      goBack={goBack}
      busy={busy}
      disabled={enabled === "" || (enabled === "yes" && areas.length === 0)}
      onSave={() => run(save)}
      fieldErrors={fieldErrors}
      errorSummary={errorSummary}
    >
      <ChoiceTiles
        ariaLabel="Yüzme turu"
        columns={2}
        value={enabled}
        onChange={setEnabled}
        options={[
          { value: "yes", label: "Evet, yapıyorum", description: "Bölgeleri ve koşulları birazdan seçeceksin." },
          { value: "no", label: "Hayır", description: "Teknem yalnız Boğaz ve şehir turu yapıyor." },
        ]}
      />

      {enabled === "yes" ? (
        <>
          <section>
            <SectionTitle hint="Birden fazla seçebilirsin.">Hangi bölgelere gidiyorsun?</SectionTitle>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[...known, ...customAreas].map((area) => (
                <ToggleTile key={area} label={area} on={areas.includes(area)} onToggle={() => toggleArea(area)} />
              ))}
            </div>
            <div className="mt-4 flex max-w-[420px] gap-2">
              <Input
                value={custom}
                maxLength={60}
                placeholder="Listede yoksa yaz"
                aria-label="Başka bir yüzme bölgesi"
                onChange={(e) => setCustom(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustom();
                  }
                }}
              />
              <Button variant="secondary" onClick={addCustom} disabled={custom.trim().length < 2 || full}>
                Ekle
              </Button>
            </div>
          </section>

          <section>
            <SectionTitle>Yüzme turu koşulları</SectionTitle>
            <div className="divide-y divide-gray-200 border-y border-gray-200">
              <CounterRow label="En kısa yüzme turu" hint="Yol süresi dahil.">
                <div className="flex items-center gap-3">
                  <NumberStepper value={minHours} onChange={setMinHours} min={1} max={ISTANBUL_LIMITS.maxHours} ariaLabel="En kısa yüzme turu (saat)" />
                  <span className="w-9 text-[15px] text-gray-500">saat</span>
                </div>
              </CounterRow>
              <CounterRow label="Yüzme turunda en fazla kişi" hint="Normal kapasiteden farklıysa yaz.">
                <NumberStepper value={capacity} onChange={setCapacity} min={1} max={ISTANBUL_LIMITS.maxGuests} ariaLabel="Yüzme turu kapasitesi" />
              </CounterRow>
              <CounterRow label="Yüzme turu saatlik fiyatı" hint="Boş bırakırsan normal saatlik fiyatın geçerli olur.">
                <PriceInput value={price} onChange={setPrice} ariaLabel="Yüzme turu saatlik fiyatı" placeholder="Aynı fiyat" />
              </CounterRow>
            </div>
          </section>
        </>
      ) : null}
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Tekne koşulları                                                  */
/* ------------------------------------------------------------------ */

const ANSWER_LABELS: Record<IstanbulConditionAnswer, string> = { yes: "Evet", paid: "Ücretli", no: "Hayır" };

export function IstanbulConditionsScreen({ boat, onSaved, goBack }: IstanbulScreenProps) {
  const profile = useMemo(() => readIstanbulProfile(boat.structuredRules), [boat.structuredRules]);
  const [answers, setAnswers] = useState<Record<string, IstanbulConditionAnswer>>(profile.conditions ?? {});
  const { busy, fieldErrors, errorSummary, run } = useStepSaver(onSaved);
  const unanswered = ISTANBUL_CONDITIONS.filter((c) => !answers[c.key]).length;

  return (
    <Screen
      title="Teknende neler serbest?"
      description="Misafir rezervasyondan önce bu cevapları görür; sürprizleri baştan önler."
      goBack={goBack}
      busy={busy}
      disabled={unanswered > 0}
      onSave={() => run(() => api.updateIstanbulProfile(boat.id, { conditions: answers }))}
      fieldErrors={fieldErrors}
      errorSummary={errorSummary}
    >
      <div className="divide-y divide-gray-200 border-y border-gray-200">
        {ISTANBUL_CONDITIONS.map((c) => (
          <div
            key={c.key}
            data-field={c.key}
            className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
          >
            <div className="min-w-0">
              <p className="text-[16px] font-medium leading-snug text-ink">{c.question}</p>
              {answers[c.key] ? (
                <p className="mt-0.5 text-[13px] text-gray-500">İlanda: “{c.lines[answers[c.key] as IstanbulConditionAnswer]}”</p>
              ) : null}
            </div>
            <div role="radiogroup" aria-label={c.question} className="flex shrink-0 gap-1 rounded-full bg-gray-100 p-1">
              {c.answers.map((a) => {
                const on = answers[c.key] === a;
                return (
                  <button
                    key={a}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setAnswers((prev) => ({ ...prev, [c.key]: a }))}
                    className={cn(
                      "h-10 min-w-[76px] rounded-full px-4 text-[14px] font-semibold transition",
                      on ? "bg-white text-ink shadow-sm" : "text-gray-500 hover:text-ink"
                    )}
                  >
                    {ANSWER_LABELS[a]}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      {unanswered > 0 ? (
        <p className="text-[14px] text-gray-500">Devam etmek için {unanswered} soru daha cevapla.</p>
      ) : null}
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Menü, paket ve ekstralar                                         */
/* ------------------------------------------------------------------ */

const OFFER_KINDS: Record<
  IstanbulOfferKind,
  {
    tab: string;
    singular: string;
    intro: string;
    empty: string;
    units: readonly IstanbulOfferUnit[];
    ideas: string[];
    descriptionHint: string;
  }
> = {
  menus: {
    tab: "Menüler",
    singular: "menü",
    intro: "Teknede sunduğun menüler. Misafir rezervasyonda bunlardan birini seçebilir.",
    empty: "Henüz menü eklemedin.",
    units: ["person"],
    ideas: ["Serpme kahvaltı", "Balık menü", "Izgara menü", "Kokteyl menü", "İftar menüsü"],
    descriptionHint: "Menüde neler var? Örn. meze tabağı, ana yemek, tatlı, alkolsüz içecekler.",
  },
  packages: {
    tab: "Paketler",
    singular: "paket",
    intro: "Kutlama ve organizasyon paketleri. Fiyat rezervasyon başınadır.",
    empty: "Henüz paket eklemedin.",
    units: ["booking"],
    ideas: ["Evlilik teklifi", "Doğum günü", "Bekarlığa veda", "Yıl dönümü"],
    descriptionHint: "Pakete neler dahil? Örn. süsleme, pasta, volkan gösterisi, fotoğraf çekimi.",
  },
  extras: {
    tab: "Ekstralar",
    singular: "ekstra",
    intro: "Tura eklenebilen tek tek hizmetler.",
    empty: "Henüz ekstra eklemedin.",
    units: ISTANBUL_OFFER_UNITS,
    ideas: ["DJ", "Canlı müzik", "Fotoğraf ve video çekimi", "Pasta", "Masa süsleme", "Garson hizmeti", "Mangal"],
    descriptionHint: "Kısaca anlat. Örn. 2 saat, kendi ekipmanıyla.",
  },
};

type OfferDraft = { id: string | null; name: string; description: string; price: string; unit: IstanbulOfferUnit };

function newOfferId() {
  return `o${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

function OfferForm({
  kind,
  draft,
  setDraft,
  onSubmit,
  onCancel,
}: {
  kind: IstanbulOfferKind;
  draft: OfferDraft;
  setDraft: (draft: OfferDraft) => void;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  const def = OFFER_KINDS[kind];
  const price = toNumber(draft.price);
  const valid = draft.name.trim().length >= 2 && price != null && price >= 0;
  return (
    <div className="space-y-4 rounded-2xl border-2 border-brand-500 bg-white p-5">
      <Field label="Ad" required>
        <Input
          autoFocus
          value={draft.name}
          maxLength={ISTANBUL_LIMITS.offerName}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          placeholder={def.ideas[0]}
        />
      </Field>
      <Field label="Açıklama" hint={def.descriptionHint}>
        <Textarea
          rows={3}
          value={draft.description}
          maxLength={ISTANBUL_LIMITS.offerDescription}
          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
        />
      </Field>
      <div className="flex flex-wrap items-end gap-4">
        <Field label="Fiyat" required>
          <PriceInput value={draft.price} onChange={(value) => setDraft({ ...draft, price: value })} />
        </Field>
        {def.units.length > 1 ? (
          <Field label="Fiyat birimi">
            <Select
              value={draft.unit}
              onChange={(e) => setDraft({ ...draft, unit: e.target.value as IstanbulOfferUnit })}
              className="w-[200px]"
            >
              {def.units.map((u) => (
                <option key={u} value={u}>
                  {ISTANBUL_OFFER_UNIT_LABELS[u]}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <p className="pb-3 text-[14px] text-gray-500">{ISTANBUL_OFFER_UNIT_LABELS[def.units[0] as IstanbulOfferUnit]}</p>
        )}
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onCancel}>
          Vazgeç
        </Button>
        <Button onClick={onSubmit} disabled={!valid}>
          <FontAwesomeIcon icon={faCheck} className="text-[13px]" aria-hidden />
          {draft.id ? "Güncelle" : "Listeye ekle"}
        </Button>
      </div>
    </div>
  );
}

export function IstanbulOffersScreen({ boat, onSaved, goBack }: IstanbulScreenProps) {
  const profile = useMemo(() => readIstanbulProfile(boat.structuredRules), [boat.structuredRules]);
  const [lists, setLists] = useState<Record<IstanbulOfferKind, IstanbulOffer[]>>({
    menus: profile.menus ?? [],
    packages: profile.packages ?? [],
    extras: profile.extras ?? [],
  });
  const [kind, setKind] = useState<IstanbulOfferKind>("menus");
  const [draft, setDraft] = useState<OfferDraft | null>(null);
  const { busy, fieldErrors, errorSummary, run } = useStepSaver(onSaved);

  const def = OFFER_KINDS[kind];
  const items = lists[kind];
  const total = lists.menus.length + lists.packages.length + lists.extras.length;
  const full = items.length >= ISTANBUL_LIMITS.offersPerKind;
  const usedNames = new Set(items.map((i) => i.name.toLocaleLowerCase("tr")));

  function startNew(name = "") {
    setDraft({ id: null, name, description: "", price: "", unit: def.units[0] as IstanbulOfferUnit });
  }

  function submitDraft() {
    if (!draft) return;
    const offer: IstanbulOffer = {
      id: draft.id ?? newOfferId(),
      name: draft.name.trim(),
      description: draft.description.trim(),
      price: toNumber(draft.price) ?? 0,
      unit: draft.unit,
    };
    setLists((prev) => ({
      ...prev,
      [kind]: draft.id ? prev[kind].map((o) => (o.id === draft.id ? offer : o)) : [...prev[kind], offer],
    }));
    setDraft(null);
  }

  return (
    <Screen
      title="Menü, paket ve ekstra hizmetlerin"
      description="Misafir rezervasyon yaparken bunları tura ekleyebilir. Şimdi boş bırakıp sonra da ekleyebilirsin."
      goBack={goBack}
      busy={busy}
      disabled={draft !== null}
      saveLabel={total === 0 && !draft ? "Şimdilik geç" : "Kaydet ve ilerle"}
      onSave={() => run(() => api.updateIstanbulProfile(boat.id, lists))}
      fieldErrors={fieldErrors}
      errorSummary={errorSummary}
    >
      <SubStepTabs
        activeId={kind}
        onChange={(id) => {
          setDraft(null);
          setKind(id as IstanbulOfferKind);
        }}
        items={(Object.keys(OFFER_KINDS) as IstanbulOfferKind[]).map((k) => ({
          id: k,
          label: OFFER_KINDS[k].tab,
          badge:
            lists[k].length > 0 ? (
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[12px] font-bold text-brand-600">{lists[k].length}</span>
            ) : undefined,
        }))}
      />

      <section>
        <p className="mb-5 text-[15px] leading-relaxed text-gray-500">{def.intro}</p>

        {items.length === 0 && !draft ? (
          <p className="rounded-2xl border border-dashed border-gray-300 px-5 py-8 text-center text-[15px] text-gray-500">
            {def.empty}
          </p>
        ) : null}

        <ul className="space-y-3">
          {items.map((offer) =>
            draft?.id === offer.id ? (
              <li key={offer.id}>
                <OfferForm kind={kind} draft={draft} setDraft={setDraft} onSubmit={submitDraft} onCancel={() => setDraft(null)} />
              </li>
            ) : (
              <li key={offer.id} className="rounded-2xl border border-gray-200 p-4 sm:p-5">
                <div className="flex items-center gap-2 sm:gap-4">
                  <p className="min-w-0 flex-1 text-[16px] font-bold leading-snug text-ink">{offer.name}</p>
                  <p className="shrink-0 whitespace-nowrap text-[16px] font-bold text-ink">
                    {formatPrice(offer.price)}
                    <span className="ml-1 text-[13px] font-medium text-gray-500">{ISTANBUL_OFFER_UNIT_SHORT[offer.unit]}</span>
                  </p>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      aria-label={`${offer.name}: düzenle`}
                      disabled={draft !== null}
                      onClick={() =>
                        setDraft({ id: offer.id, name: offer.name, description: offer.description ?? "", price: String(offer.price), unit: offer.unit })
                      }
                      className="grid h-9 w-9 place-items-center rounded-full text-gray-500 transition hover:bg-gray-100 hover:text-ink disabled:opacity-40"
                    >
                      <FontAwesomeIcon icon={faPenToSquare} className="text-[14px]" aria-hidden />
                    </button>
                    <button
                      type="button"
                      aria-label={`${offer.name}: sil`}
                      disabled={draft !== null}
                      onClick={() => setLists((prev) => ({ ...prev, [kind]: prev[kind].filter((o) => o.id !== offer.id) }))}
                      className="grid h-9 w-9 place-items-center rounded-full text-gray-500 transition hover:bg-danger-50 hover:text-danger-600 disabled:opacity-40"
                    >
                      <FontAwesomeIcon icon={faTrash} className="text-[13px]" aria-hidden />
                    </button>
                  </div>
                </div>
                {offer.description ? (
                  <p className="mt-1.5 line-clamp-2 text-[14px] leading-relaxed text-gray-500">{offer.description}</p>
                ) : null}
              </li>
            )
          )}
          {draft && draft.id === null ? (
            <li>
              <OfferForm kind={kind} draft={draft} setDraft={setDraft} onSubmit={submitDraft} onCancel={() => setDraft(null)} />
            </li>
          ) : null}
        </ul>

        {!draft && !full ? (
          <div className="mt-5">
            <Button variant="secondary" onClick={() => startNew()}>
              <FontAwesomeIcon icon={faPlus} className="text-[13px]" aria-hidden />
              Yeni {def.singular} ekle
            </Button>
            <div className="mt-5">
              <p className="mb-2 text-[13px] font-semibold text-gray-500">Hızlı başla</p>
              <div className="flex flex-wrap gap-2">
                {def.ideas
                  .filter((idea) => !usedNames.has(idea.toLocaleLowerCase("tr")))
                  .map((idea) => (
                    <button
                      key={idea}
                      type="button"
                      onClick={() => startNew(idea)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3.5 text-[14px] font-medium text-ink transition hover:border-gray-400"
                    >
                      <FontAwesomeIcon icon={faPlus} className="text-[11px] text-gray-400" aria-hidden />
                      {idea}
                    </button>
                  ))}
              </div>
            </div>
          </div>
        ) : null}
        {draft ? (
          <p className="mt-4 text-[14px] text-gray-500">Devam etmeden önce açık formu listeye ekle ya da vazgeç.</p>
        ) : null}
      </section>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* 6. Ödeme ve rezervasyon                                             */
/* ------------------------------------------------------------------ */

export function IstanbulPaymentScreen({ boat, onSaved, goBack }: IstanbulScreenProps) {
  const profile = useMemo(() => readIstanbulProfile(boat.structuredRules), [boat.structuredRules]);
  const [methods, setMethods] = useState<IstanbulPaymentMethod[]>(profile.payment?.remainingMethods ?? []);
  const [approval, setApproval] = useState<"INSTANT" | "MANUAL" | "">(profile.payment ? boat.approvalType : "");
  const { busy, fieldErrors, errorSummary, run } = useStepSaver(onSaved);

  async function save() {
    if (approval && approval !== boat.approvalType) await api.updateApprovalType(boat.id, approval);
    return api.updateIstanbulProfile(boat.id, { payment: { remainingMethods: methods } });
  }

  return (
    <Screen
      title="Rezervasyon ve ödeme"
      description="Rezervasyonların nasıl onaylanacağını ve ön ödemeden kalan tutarı teknede nasıl aldığını seç."
      goBack={goBack}
      busy={busy}
      disabled={methods.length === 0 || approval === ""}
      onSave={() => run(save)}
      fieldErrors={fieldErrors}
      errorSummary={errorSummary}
    >
      <section>
        <SectionTitle hint="Rezervasyon geldiğinde ne olsun?">Rezervasyon onayı</SectionTitle>
        <ChoiceTiles
          ariaLabel="Rezervasyon onayı"
          columns={2}
          value={approval}
          onChange={setApproval}
          options={[
            {
              value: "INSTANT",
              label: "Anında rezervasyon",
              description: "Takvimin boşsa misafir senden onay beklemeden ayırtır.",
              icon: faBolt,
            },
            {
              value: "MANUAL",
              label: "Önce ben onaylarım",
              description: "Her talebi önce sen görür, uygunsa onaylarsın.",
              icon: faUserCheck,
            },
          ]}
        />
      </section>

      <section>
        <SectionTitle hint="Birden fazla seçebilirsin.">Kalan tutarı teknede nasıl alıyorsun?</SectionTitle>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {ISTANBUL_PAYMENT_METHODS.map((m) => (
            <ToggleTile
              key={m}
              label={ISTANBUL_PAYMENT_METHOD_LABELS[m]}
              on={methods.includes(m)}
              onToggle={() => setMethods((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]))}
            />
          ))}
        </div>
      </section>

      <Alert variant="info">
        Ön ödeme oranını ve iptal koşulunu bir önceki “Fiyat” adımında belirledin; istediğin zaman oradan değiştirebilirsin.
      </Alert>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Önizlemedeki özet                                                   */
/* ------------------------------------------------------------------ */

function SummaryRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-4 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-6">
      <dt className="text-[14px] font-semibold text-gray-500">{label}</dt>
      <dd className="text-[15px] leading-relaxed text-ink">{children}</dd>
    </div>
  );
}

function offerLine(list: IstanbulOffer[] | undefined) {
  if (!list || list.length === 0) return "Yok";
  return list.map((o) => `${o.name} (${formatPrice(o.price)}${ISTANBUL_OFFER_UNIT_SHORT[o.unit]})`).join(" · ");
}

/** Genel önizlemenin göstermediği İstanbul bilgileri. */
export function IstanbulSummary({ profile }: { profile: IstanbulProfile }) {
  const ports = (profile.ports ?? []).map((slug) => getIstanbulHarbour(slug)?.name).filter(Boolean);
  const { schedule, swim, conditions, payment } = profile;
  return (
    <section className="rounded-card border border-gray-200 p-5 sm:p-7">
      <h2 className="text-[19px] font-bold tracking-[-0.01em] text-ink">İstanbul tur bilgileri</h2>
      <dl className="mt-2 divide-y divide-gray-200">
        <SummaryRow label="Kalkış limanları">{ports.length ? ports.join(" · ") : "Seçilmedi"}</SummaryRow>
        <SummaryRow label="Çalışma saatleri">
          {schedule
            ? `${schedule.startTime} – ${schedule.endTime} · en kısa tur ${schedule.minHours} saat${
                schedule.specialDayMinHours ? ` (özel günlerde ${schedule.specialDayMinHours} saat)` : ""
              }`
            : "Girilmedi"}
        </SummaryRow>
        {profile.capacity?.dining ? (
          <SummaryRow label="Yemekli kapasite">{profile.capacity.dining} kişi</SummaryRow>
        ) : null}
        <SummaryRow label="Yüzme turu">
          {swim
            ? swim.enabled
              ? [
                  swim.areas.join(", "),
                  swim.minHours ? `en kısa ${swim.minHours} saat` : null,
                  swim.capacity ? `en fazla ${swim.capacity} kişi` : null,
                  swim.hourlyPrice != null ? `${formatPrice(swim.hourlyPrice)}/saat` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")
              : "Yapılmıyor"
            : "Girilmedi"}
        </SummaryRow>
        <SummaryRow label="Koşullar">
          {conditions ? (
            <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
              {ISTANBUL_CONDITIONS.map((c) => {
                const answer = conditions[c.key];
                return answer ? <li key={c.key}>{c.lines[answer]}</li> : null;
              })}
            </ul>
          ) : (
            "Girilmedi"
          )}
        </SummaryRow>
        <SummaryRow label="Yemek menüleri">{offerLine(profile.menus)}</SummaryRow>
        <SummaryRow label="Paketler">{offerLine(profile.packages)}</SummaryRow>
        <SummaryRow label="Ekstra hizmetler">{offerLine(profile.extras)}</SummaryRow>
        <SummaryRow label="Kalan ödeme">
          {payment ? payment.remainingMethods.map((m) => ISTANBUL_PAYMENT_METHOD_LABELS[m]).join(" · ") : "Girilmedi"}
        </SummaryRow>
      </dl>
    </section>
  );
}
