"use client";

/**
 * İstanbul teknelerine özel sihirbaz ekranları: kalkış limanı, tur düzeni, tekne
 * koşulları, menü / paket / ekstralar, rezervasyon ve ödeme.
 * Hepsi `api.updateIstanbulProfile` ile, yalnız kendi bölümünü kaydeder.
 */

import {
  Button,
  cn,
  Field,
  FontAwesomeIcon,
  faArrowRight,
  faBolt,
  faBuildingColumns,
  faCheck,
  faChevronDown,
  faClock,
  faCreditCard,
  faMoneyBillWave,
  faPenToSquare,
  faPlus,
  faTrash,
  faUserCheck,
  Input,
  Select,
  Textarea,
} from "@ahoy/ui";
import {
  ISTANBUL_CANCELLATION_POLICIES,
  ISTANBUL_CANCELLATION_RULE_KEY,
  ISTANBUL_CABIN_CONDITION_KEY,
  ISTANBUL_CONDITIONS,
  ISTANBUL_DEPOSIT_CHOICES,
  ISTANBUL_DEPOSIT_RULE_KEY,
  ISTANBUL_HARBOURS,
  ISTANBUL_LIMITS,
  ISTANBUL_OFFER_UNIT_LABELS,
  ISTANBUL_OFFER_UNIT_SHORT,
  ISTANBUL_OFFER_UNITS,
  ISTANBUL_PAYMENT_METHOD_LABELS,
  ISTANBUL_PAYMENT_METHODS,
  ISTANBUL_SHORE_LABELS,
  getIstanbulHarbour,
  hourlyRentalTotal,
  istanbulCancellationText,
  istanbulWorkingHours,
  readIstanbulProfile,
  type IstanbulCancellationPolicy,
  type IstanbulConditionAnswer,
  type IstanbulDepositChoice,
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
  CounterRow,
  OptionRows,
  SectionTitle,
  SubStepTabs,
  TileCheck,
  WizardBackButton,
  WizardFooterBar,
  WizardHeading,
  tileClass,
} from "./focus";
import { NumberStepper } from "./NumberStepper";
import { StepValidationAlert } from "./step-validation-alert";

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
  disabledHint,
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
  /** Düğme kapalıyken nedenini söyler ("Devam etmek için bir liman seç."). */
  disabledHint?: string;
  onSave: () => void;
  saveLabel?: string;
  fieldErrors: Record<string, string>;
  errorSummary: string | null;
}) {
  const hint = disabled && !busy ? disabledHint : undefined;
  return (
    <div>
      <WizardHeading title={title} description={description} />
      <div className="space-y-10">
        <StepValidationAlert fieldErrors={fieldErrors} errorSummary={errorSummary} />
        {children}
        {hint ? (
          <p role="status" className="text-[14px] font-medium text-gray-600 sm:hidden">
            {hint}
          </p>
        ) : null}
      </div>
      <WizardFooterBar>
        <WizardBackButton onClick={goBack} />
        <div className="flex items-center gap-5">
          {hint ? (
            <span role="status" className="hidden max-w-[320px] text-right text-[13.5px] leading-snug text-gray-500 sm:block">
              {hint}
            </span>
          ) : null}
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
        </div>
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
/* 1. Kalkış limanı                                                    */
/* ------------------------------------------------------------------ */

const SHORE_ORDER: IstanbulShore[] = ["bosphorus_europe", "bosphorus_asia", "golden_horn", "marmara"];

export function IstanbulPortsScreen({ boat, onSaved, goBack }: IstanbulScreenProps) {
  const profile = useMemo(() => readIstanbulProfile(boat.structuredRules), [boat.structuredRules]);
  // İlk sürümde birden fazla liman seçilebiliyordu; o kayıtlarda ilki (ana liman) seçili gelir.
  const [port, setPort] = useState<string>(profile.ports?.[0] ?? "");
  const { busy, fieldErrors, errorSummary, run } = useStepSaver(onSaved);
  const chosen = port ? getIstanbulHarbour(port) : undefined;

  return (
    <Screen
      title="Teknen hangi limandan kalkıyor?"
      description="Misafiri aldığın limanı seç. İlanın haritada ve aramalarda bu limanda görünür."
      goBack={goBack}
      busy={busy}
      disabled={!chosen}
      disabledHint="Devam etmek için bir liman seç."
      onSave={() => run(() => api.updateIstanbulProfile(boat.id, { ports: [port] }))}
      fieldErrors={fieldErrors}
      errorSummary={errorSummary}
    >
      {SHORE_ORDER.map((shore) => (
        <section key={shore} role="radiogroup" aria-label={ISTANBUL_SHORE_LABELS[shore]}>
          <SectionTitle>{ISTANBUL_SHORE_LABELS[shore]}</SectionTitle>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {ISTANBUL_HARBOURS.filter((h) => h.shore === shore).map((h) => {
              const on = port === h.slug;
              return (
                <button
                  key={h.slug}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setPort(h.slug)}
                  className={cn(tileClass(on), "flex min-h-[64px] flex-col justify-center py-3 pl-4 pr-9")}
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

/** Saat seçenekleri: yarım saatlik adımlar. Kayıtlı başka bir saat varsa listeye eklenir. */
const HALF_HOURS = Array.from(
  { length: 48 },
  (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`
);
const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
/** "En kısa tur" için hazır süreler (saat). */
const HOUR_CHOICES = [1, 2, 3, 4, 5, 6, 8, 10, 12];

/** Airbnb'deki giriş/çıkış kutusu gibi: iki yarım, büyük saat, altında görünmez açılır liste. */
function TimeHalf({
  label,
  value,
  onChange,
  note,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  note?: string;
}) {
  const options = HALF_HOURS.includes(value) ? HALF_HOURS : [...HALF_HOURS, value].sort();
  return (
    <label className="relative block cursor-pointer px-5 py-4 transition hover:bg-gray-50 focus-within:bg-gray-50">
      <span className="block text-[11.5px] font-bold uppercase tracking-[0.08em] text-ink">{label}</span>
      <span className="mt-1 flex items-baseline gap-2">
        <span className="text-[26px] font-semibold tabular-nums leading-tight text-ink">{value}</span>
        {note ? <span className="hidden text-[13px] font-medium text-gray-500 sm:inline">{note}</span> : null}
      </span>
      <FontAwesomeIcon
        icon={faChevronDown}
        className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 text-[13px] text-gray-400"
        aria-hidden
      />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      >
        {options.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Günün 24 saati üzerinde açık olunan aralık (gece yarısını aşarsa iki parça). */
function DayBar({ startTime, endTime }: { startTime: string; endTime: string }) {
  const s = toMinutes(startTime);
  const e = toMinutes(endTime);
  const parts: Array<[number, number]> = e > s ? [[s, e]] : e === s ? [[0, 1440]] : [[s, 1440], [0, e]];
  return (
    <div aria-hidden>
      <div className="relative h-2.5 overflow-hidden rounded-full bg-gray-100">
        {parts.map(([a, b]) => (
          <div
            key={a}
            className="absolute inset-y-0 bg-brand-500"
            style={{ left: `${(a / 1440) * 100}%`, width: `${((b - a) / 1440) * 100}%` }}
          />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[12px] tabular-nums text-gray-400">
        <span>00</span>
        <span>06</span>
        <span>12</span>
        <span>18</span>
        <span>24</span>
      </div>
    </div>
  );
}

/** Airbnb'deki "Yatak odası: 1 2 3 4 …" sırası gibi saat seçimi. */
function HourPills({
  value,
  onChange,
  maxHours,
  ariaLabel,
}: {
  value: number | null;
  onChange: (hours: number) => void;
  maxHours: number;
  ariaLabel: string;
}) {
  const choices = value != null && !HOUR_CHOICES.includes(value) ? [...HOUR_CHOICES, value].sort((a, b) => a - b) : HOUR_CHOICES;
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="flex flex-wrap gap-2">
      {choices.map((h) => {
        const on = value === h;
        const tooLong = h > maxHours;
        return (
          <button
            key={h}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={tooLong && !on}
            onClick={() => onChange(h)}
            className={cn(
              "h-11 min-w-[64px] rounded-full border px-4 text-[15px] font-semibold transition",
              on
                ? "border-ink bg-ink text-white"
                : "border-gray-300 bg-white text-ink hover:border-ink disabled:cursor-not-allowed disabled:border-gray-200 disabled:text-gray-300 disabled:hover:border-gray-200"
            )}
          >
            {h} saat
          </button>
        );
      })}
    </div>
  );
}

/** Açma/kapama düğmesi (Airbnb ayarlarındaki gibi). */
function Switch({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-8 w-[52px] shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2",
        checked ? "bg-ink" : "bg-gray-300"
      )}
    >
      <span
        className={cn(
          "absolute left-1 top-1 h-6 w-6 rounded-full bg-white shadow transition-transform",
          checked && "translate-x-5"
        )}
      />
    </button>
  );
}

export function IstanbulScheduleScreen({ boat, onSaved, goBack }: IstanbulScreenProps) {
  const profile = useMemo(() => readIstanbulProfile(boat.structuredRules), [boat.structuredRules]);
  const totalCapacity = boat.features.find((f) => f.key === "capacity")?.value?.trim() || "";

  const [startTime, setStartTime] = useState(profile.schedule?.startTime ?? "09:00");
  const [endTime, setEndTime] = useState(profile.schedule?.endTime ?? "23:00");
  const [minHours, setMinHours] = useState<number | null>(profile.schedule?.minHours ?? 2);
  const [specialOn, setSpecialOn] = useState(profile.schedule?.specialDayMinHours != null);
  const [specialHours, setSpecialHours] = useState<number | null>(profile.schedule?.specialDayMinHours ?? 4);
  const [dining, setDining] = useState(numText(profile.capacity?.dining));
  const { busy, fieldErrors, errorSummary, run } = useStepSaver(onSaved);

  const open = istanbulWorkingHours(startTime, endTime);
  const overnight = endTime <= startTime && endTime !== startTime;
  const tooLong = minHours != null && minHours > open;
  const specialTooLong = specialOn && specialHours != null && specialHours > open;

  function save() {
    return api.updateIstanbulProfile(boat.id, {
      schedule: {
        startTime,
        endTime,
        minHours: minHours ?? 1,
        specialDayMinHours: specialOn ? specialHours : null,
      },
      capacity: { dining: toNumber(dining) },
    });
  }

  const openText = `Günde ${String(open).replace(".", ",")} saat açıksın`;

  return (
    <Screen
      title="Turların nasıl işliyor?"
      description="Sabit saat dilimi yok: misafir, senin belirlediğin saatler içinde başlangıç saatini ve süreyi kendisi seçer."
      goBack={goBack}
      busy={busy}
      disabled={minHours == null || tooLong || specialTooLong}
      disabledHint={tooLong || specialTooLong ? "En kısa tur, çalışma saatlerinden uzun olamaz." : "En kısa tur süresini seç."}
      onSave={() => run(save)}
      fieldErrors={fieldErrors}
      errorSummary={errorSummary}
    >
      <section>
        <SectionTitle hint="Günün ilk turunun başlayabileceği ve son turun biteceği saat.">Çalışma saatleri</SectionTitle>
        <div className="grid grid-cols-2 divide-x divide-gray-300 overflow-hidden rounded-2xl border border-gray-300">
          <TimeHalf label="İlk tur başlar" value={startTime} onChange={setStartTime} />
          <TimeHalf
            label="Son tur biter"
            value={endTime}
            onChange={setEndTime}
            note={overnight ? "ertesi gün" : endTime === "00:00" ? "gece yarısı" : undefined}
          />
        </div>
        <div className="mt-5 rounded-2xl bg-gray-50 px-5 py-4">
          <p className="mb-3 flex items-start gap-2 text-[15px] font-semibold text-ink">
            <FontAwesomeIcon icon={faClock} className="mt-[4px] text-[14px] text-brand-500" aria-hidden />
            <span>
              {openText}
              {overnight ? <span className="font-normal text-gray-500"> · son tur ertesi gün biter</span> : null}
            </span>
          </p>
          <DayBar startTime={startTime} endTime={endTime} />
        </div>
      </section>

      <section className="border-t border-gray-200 pt-10">
        <SectionTitle hint="Misafir bundan kısa bir tur ayırtamaz.">
          En kısa tur
          <span className="ml-0.5 text-danger-500" aria-hidden>
            *
          </span>
        </SectionTitle>
        <HourPills value={minHours} onChange={setMinHours} maxHours={open} ariaLabel="En kısa tur (saat)" />
        {tooLong ? (
          <p className="mt-3 text-caption text-danger-600">En kısa tur, çalışma saatlerinden uzun olamaz.</p>
        ) : null}

        <div className="mt-8 rounded-2xl border border-gray-200 p-5">
          <div className="flex items-center justify-between gap-5">
            <div className="min-w-0">
              <p className="text-[16px] font-semibold text-ink">Özel günlerde en kısa tur farklı</p>
              <p className="mt-0.5 text-[13.5px] text-gray-500">Yılbaşı, bayram ve benzeri yoğun günler için.</p>
            </div>
            <Switch checked={specialOn} onChange={setSpecialOn} label="Özel günlerde en kısa tur farklı" />
          </div>
          {specialOn ? (
            <div className="mt-5 border-t border-gray-200 pt-5">
              <HourPills
                value={specialHours}
                onChange={setSpecialHours}
                maxHours={open}
                ariaLabel="Özel günlerde en kısa tur (saat)"
              />
            </div>
          ) : null}
        </div>
      </section>

      <section className="border-t border-gray-200 pt-10">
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
/* 3. Tekne koşulları                                                  */
/* ------------------------------------------------------------------ */

const ANSWER_LABELS: Record<IstanbulConditionAnswer, string> = { yes: "Evet", paid: "Ücretli", no: "Hayır" };

export function IstanbulConditionsScreen({ boat, onSaved, goBack }: IstanbulScreenProps) {
  const profile = useMemo(() => readIstanbulProfile(boat.structuredRules), [boat.structuredRules]);
  const [answers, setAnswers] = useState<Record<string, IstanbulConditionAnswer>>(profile.conditions ?? {});
  const { busy, fieldErrors, errorSummary, run } = useStepSaver(onSaved);
  // Kabin sorusu "Tekne" ekranının Kabin + Tuvalet sekmesinde sorulur; kayıttaki cevap korunur.
  const questions = ISTANBUL_CONDITIONS.filter((c) => c.key !== ISTANBUL_CABIN_CONDITION_KEY);
  const unanswered = questions.filter((c) => !answers[c.key]).length;

  return (
    <Screen
      title="Teknende neler serbest?"
      description="Misafir rezervasyondan önce bu cevapları görür; sürprizleri baştan önler."
      goBack={goBack}
      busy={busy}
      disabled={unanswered > 0}
      disabledHint={`Devam etmek için ${unanswered} soru daha cevapla.`}
      onSave={() => run(() => api.updateIstanbulProfile(boat.id, { conditions: answers }))}
      fieldErrors={fieldErrors}
      errorSummary={errorSummary}
    >
      <div className="divide-y divide-gray-200 border-y border-gray-200">
        {questions.map((c) => (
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
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Menü, paket ve ekstralar                                         */
/* ------------------------------------------------------------------ */

type CatalogItem = { name: string; unit: IstanbulOfferUnit };
const perPerson = (name: string): CatalogItem => ({ name, unit: "person" });
const perBooking = (name: string): CatalogItem => ({ name, unit: "booking" });
const perHour = (name: string): CatalogItem => ({ name, unit: "hour" });

const OFFER_KINDS: Record<
  IstanbulOfferKind,
  {
    tab: string;
    singular: string;
    intro: string;
    empty: string;
    units: readonly IstanbulOfferUnit[];
    /** İstanbul teknelerinde sık sunulan hizmetler; kaptan fiyatını yazıp listesine ekler. */
    catalog: CatalogItem[];
    descriptionHint: string;
  }
> = {
  menus: {
    tab: "Menüler",
    singular: "menü",
    intro: "Teknede sunduğun yemek menüleri. Fiyat kişi başınadır; misafir rezervasyonda bunlardan birini seçebilir.",
    empty: "Henüz menü eklemedin.",
    units: ["person"],
    catalog: [
      "Klasik Yemek Menü",
      "Lüks Balık Menü",
      "Lüks İftar Menü",
      "Serpme Kahvaltı",
      "Klasik Kokteyl Menü",
      "Karışık Izgara Menü",
      "Mevsim Balığı Izgara Menü",
      "Tavuk Izgara Menü",
      "Kokteyl Menü",
      "Ekonomik Kokteyl Menü",
      "Lüks Kokteyl Menü",
    ].map(perPerson),
    descriptionHint: "Menüde neler var? Örn. meze tabağı, ana yemek, tatlı, alkolsüz içecekler.",
  },
  packages: {
    tab: "Paketler",
    singular: "paket",
    intro: "Kutlama ve organizasyon paketleri. Fiyat rezervasyon başınadır.",
    empty: "Henüz paket eklemedin.",
    units: ["booking"],
    catalog: [
      "Lüks Evlilik Teklifi Paketi",
      "Klasik Evlilik Teklifi Paketi",
      "Ekonomik Evlilik Teklifi Paketi",
      "Bekarlığa Veda Süsleme Paketi",
    ].map(perBooking),
    descriptionHint: "Pakete neler dahil? Örn. süsleme, pasta, volkan gösterisi, fotoğraf çekimi.",
  },
  extras: {
    tab: "Ekstralar",
    singular: "ekstra",
    intro: "Tura eklenebilen tek tek hizmetler.",
    empty: "Henüz ekstra eklemedin.",
    units: ISTANBUL_OFFER_UNITS,
    catalog: [
      perHour("Özel DJ"),
      perBooking("Barbekü"),
      perBooking("Rehber"),
      perBooking("4-6 Kişilik Pasta"),
      perBooking("8-12 Kişilik Pasta"),
      perPerson("Doğum Günü Pastası"),
      perPerson("Düğün Pastası"),
      perBooking("Masa Süsleme"),
      perBooking("Balon Süsleme"),
      perBooking("Balon ve Masa Süsleme"),
      perBooking("Gül Buketi"),
      perBooking("Karışık Kır Çiçeği Buketi"),
      perPerson("Servis Hizmeti"),
      perBooking("Servis Elemanı"),
      perHour("Fasıl Ekibi"),
      perHour("Kemancı"),
      perBooking("Boğazda Lazer Gösterisi"),
      perBooking("Volkanlı Karşılama Seremonisi"),
      perHour("Fotoğraf ve Video Çekimi"),
    ],
    descriptionHint: "Kısaca anlat. Örn. 2 saat, kendi ekipmanıyla.",
  },
};

type OfferDraft = { id: string | null; name: string; description: string; price: string; unit: IstanbulOfferUnit };

function newOfferId() {
  return `o${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

const lower = (text: string) => text.toLocaleLowerCase("tr");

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
  const nameOk = draft.name.trim().length >= 2;
  const priceOk = price != null && price >= 0;
  const [touched, setTouched] = useState(false);
  return (
    <div className="space-y-4 rounded-2xl border border-ink bg-white p-5 shadow-[inset_0_0_0_1px_#0B1F4B]">
      <Field
        label="Ad"
        required
        hint={`En az 2, en fazla ${ISTANBUL_LIMITS.offerName} karakter.`}
        error={touched && !nameOk ? "Ad en az 2 karakter olmalı." : undefined}
      >
        <Input
          autoFocus
          value={draft.name}
          error={touched && !nameOk}
          maxLength={ISTANBUL_LIMITS.offerName}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          placeholder={def.catalog[0]?.name}
        />
      </Field>
      <Field
        label="Açıklama"
        hint={`${def.descriptionHint} ${draft.description.length}/${ISTANBUL_LIMITS.offerDescription}`}
      >
        <Textarea
          rows={3}
          value={draft.description}
          maxLength={ISTANBUL_LIMITS.offerDescription}
          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
        />
      </Field>
      <div className="flex flex-wrap items-start gap-4">
        <Field label="Fiyat" required error={touched && !priceOk ? "Fiyatı gir." : undefined}>
          <PriceInput value={draft.price} error={touched && !priceOk} onChange={(value) => setDraft({ ...draft, price: value })} />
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
          <p className="pt-[42px] text-[14px] text-gray-500">{ISTANBUL_OFFER_UNIT_LABELS[def.units[0] as IstanbulOfferUnit]}</p>
        )}
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onCancel}>
          Vazgeç
        </Button>
        <Button
          onClick={() => {
            if (nameOk && priceOk) onSubmit();
            else setTouched(true);
          }}
        >
          <FontAwesomeIcon icon={faCheck} className="text-[13px]" aria-hidden />
          {draft.id ? "Güncelle" : "Listeye ekle"}
        </Button>
      </div>
    </div>
  );
}

/** Hazır listedeki bir hizmet: fiyat yazılır, "Ekle" ile kaptanın listesine geçer. */
function CatalogRow({ item, disabled, onAdd }: { item: CatalogItem; disabled: boolean; onAdd: (price: number) => void }) {
  const [price, setPrice] = useState("");
  const value = toNumber(price);
  const ok = value != null && value >= 0;
  const add = () => {
    if (ok && !disabled) onAdd(value);
  };
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
      <p className="min-w-[150px] flex-1 text-[15px] font-semibold leading-snug text-ink">{item.name}</p>
      <div className="flex items-center gap-2">
        <div className="relative w-[124px]">
          <Input
            type="number"
            inputMode="decimal"
            min={0}
            value={price}
            placeholder="Fiyat"
            aria-label={`${item.name} fiyatı (${ISTANBUL_OFFER_UNIT_LABELS[item.unit]})`}
            onChange={(e) => setPrice(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
            className="h-10 pr-8 text-[14.5px] font-semibold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[14px] font-semibold text-gray-400">₺</span>
        </div>
        <span className="w-[42px] text-[13px] text-gray-500">{ISTANBUL_OFFER_UNIT_SHORT[item.unit]}</span>
        <Button variant="secondary" size="sm" disabled={!ok || disabled} onClick={add} aria-label={`${item.name}: listeye ekle`}>
          Ekle
        </Button>
      </div>
    </li>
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
  const usedNames = new Set(items.map((i) => lower(i.name)));
  const suggestions = def.catalog.filter((c) => !usedNames.has(lower(c.name)));

  function startNew() {
    setDraft({ id: null, name: "", description: "", price: "", unit: def.units[0] as IstanbulOfferUnit });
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

  function addFromCatalog(item: CatalogItem, price: number) {
    setLists((prev) => ({
      ...prev,
      [kind]: [...prev[kind], { id: newOfferId(), name: item.name, description: "", price, unit: item.unit }],
    }));
  }

  return (
    <Screen
      title="Menü, paket ve ekstra hizmetlerin"
      description="Misafir rezervasyon yaparken bunları tura ekleyebilir. Hazır listeden fiyatını yazıp ekleyebilir ya da kendininkini oluşturabilirsin. Şimdi boş bırakıp sonra da ekleyebilirsin."
      goBack={goBack}
      busy={busy}
      disabled={draft !== null}
      disabledHint="Önce açık formu listeye ekle ya da vazgeç."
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

        <h3 className="mb-3 text-[15px] font-bold text-ink">
          Senin listen <span className="font-medium text-gray-500">({items.length})</span>
        </h3>
        {items.length === 0 && !draft ? (
          <p className="rounded-2xl border border-dashed border-gray-300 px-5 py-7 text-center text-[15px] text-gray-500">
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
                ) : (
                  <button
                    type="button"
                    disabled={draft !== null}
                    onClick={() =>
                      setDraft({ id: offer.id, name: offer.name, description: "", price: String(offer.price), unit: offer.unit })
                    }
                    className="mt-1 text-[13.5px] font-semibold text-brand-600 hover:underline disabled:opacity-40"
                  >
                    Açıklama ekle
                  </button>
                )}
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
          <div className="mt-4">
            <Button variant="secondary" onClick={startNew}>
              <FontAwesomeIcon icon={faPlus} className="text-[13px]" aria-hidden />
              Kendi {def.singular === "ekstra" ? "ekstranı" : def.singular === "paket" ? "paketini" : "menünü"} yaz
            </Button>
          </div>
        ) : null}
        {full ? (
          <p className="mt-4 text-[14px] text-gray-500">Bu bölüme en fazla {ISTANBUL_LIMITS.offersPerKind} kayıt eklenebilir.</p>
        ) : null}
      </section>

      {suggestions.length > 0 && !full ? (
        <section className="rounded-2xl bg-cream/70 p-5 sm:p-6">
          <h3 className="text-[16px] font-bold text-ink">Hazır listeden ekle</h3>
          <p className="mt-1 text-[14px] leading-relaxed text-gray-500">
            Sunduğun hizmetin fiyatını yaz, “Ekle”ye bas. Adını ve açıklamasını sonra listenden düzenleyebilirsin.
          </p>
          <ul className="mt-3 divide-y divide-gray-200/80">
            {suggestions.map((item) => (
              <CatalogRow key={`${kind}-${item.name}`} item={item} disabled={draft !== null} onAdd={(price) => addFromCatalog(item, price)} />
            ))}
          </ul>
        </section>
      ) : null}
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Rezervasyon ve ödeme                                             */
/* ------------------------------------------------------------------ */

const DEPOSIT_OPTIONS: Record<IstanbulDepositChoice, { label: string; tag: string; share: number; description: string }> = {
  percent_20: {
    label: "%20 ön ödeme, %80 teknede",
    tag: "%20 + %80",
    share: 0.2,
    description: "Misafir %20'yi rezervasyonda Ahoy Boat'a öder, kalan %80'i teknede sana öder.",
  },
  full: {
    label: "Tam ödeme",
    tag: "%100",
    share: 1,
    description: "Misafir tutarın tamamını rezervasyonda Ahoy Boat'a öder. Teknede ödeme alınmaz.",
  },
};

const CANCELLATION_NAMES: Record<IstanbulCancellationPolicy, string> = {
  flexible: "Esnek",
  moderate: "Orta",
  strict: "Katı",
};

const PAYMENT_METHOD_ICONS = { cash: faMoneyBillWave, transfer: faBuildingColumns, card: faCreditCard } as const;

const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T =>
  (list as readonly unknown[]).includes(value);

export function IstanbulPaymentScreen({ boat, onSaved, goBack }: IstanbulScreenProps) {
  const profile = useMemo(() => readIstanbulProfile(boat.structuredRules), [boat.structuredRules]);
  const rules = (boat.structuredRules ?? {}) as Record<string, unknown>;
  const storedDeposit = rules[ISTANBUL_DEPOSIT_RULE_KEY];
  const storedPolicy = rules[ISTANBUL_CANCELLATION_RULE_KEY];

  const [approval, setApproval] = useState<"INSTANT" | "MANUAL" | "">(profile.payment ? boat.approvalType : "");
  // Eski "%50" kaydı artık sunulmuyor: kaptan iki seçenekten birini yeniden seçer.
  const [deposit, setDeposit] = useState<IstanbulDepositChoice | "">(
    isOneOf(ISTANBUL_DEPOSIT_CHOICES, storedDeposit) ? storedDeposit : ""
  );
  const [methods, setMethods] = useState<IstanbulPaymentMethod[]>(profile.payment?.remainingMethods ?? []);
  const [policy, setPolicy] = useState<IstanbulCancellationPolicy | "">(
    isOneOf(ISTANBUL_CANCELLATION_POLICIES, storedPolicy) ? storedPolicy : ""
  );
  const { busy, fieldErrors, errorSummary, run } = useStepSaver(onSaved);

  // Örnek hesap: saatlik fiyat ve en kısa tur girilmişse, ön ödemenin kaç lira ettiğini gösterir.
  const hourly = boat.pricing.find((p) => p.listingModelKey === "hourly")?.price;
  const hours = profile.schedule?.minHours;
  const sample = hourly && hours ? hourlyRentalTotal(hours, Number(hourly), profile.pricing?.hourPrices) : null;

  const missing = [
    approval === "" ? "onay biçimini" : null,
    deposit === "" ? "ödeme şeklini" : null,
    deposit === "percent_20" && methods.length === 0 ? "teknede ödeme yolunu" : null,
    policy === "" ? "iptal koşulunu" : null,
  ].filter(Boolean) as string[];

  async function save() {
    if (approval && approval !== boat.approvalType) await api.updateApprovalType(boat.id, approval);
    return api.updateIstanbulProfile(boat.id, {
      payment: {
        remainingMethods: deposit === "full" ? [] : methods,
        depositType: deposit as IstanbulDepositChoice,
        cancellationPolicy: policy as IstanbulCancellationPolicy,
      },
    });
  }

  return (
    <Screen
      title="Rezervasyon ve ödeme"
      description="Rezervasyonların nasıl onaylanacağını, misafirin nasıl ödeyeceğini ve iptal koşulunu belirle."
      goBack={goBack}
      busy={busy}
      disabled={missing.length > 0}
      disabledHint={`Devam etmek için ${missing.join(", ")} seç.`}
      onSave={() => run(save)}
      fieldErrors={fieldErrors}
      errorSummary={errorSummary}
    >
      <section>
        <SectionTitle>Rezervasyonlar nasıl onaylansın?</SectionTitle>
        <OptionRows
          ariaLabel="Rezervasyon onayı"
          selected={approval ? [approval] : []}
          onSelect={setApproval}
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

      <section data-field="depositType">
        <SectionTitle hint="Misafir rezervasyonda yalnızca seçtiğin ödeme şeklini görür.">
          Misafir nasıl ödesin?
        </SectionTitle>
        <OptionRows
          ariaLabel="Ödeme şekli"
          columns={2}
          error={!!fieldErrors.depositType}
          selected={deposit ? [deposit] : []}
          onSelect={setDeposit}
          options={ISTANBUL_DEPOSIT_CHOICES.map((value) => ({
            value,
            label: DEPOSIT_OPTIONS[value].label,
            tag: DEPOSIT_OPTIONS[value].tag,
            description: DEPOSIT_OPTIONS[value].description,
          }))}
        />
        {sample && deposit ? (
          <dl className="mt-4 grid gap-x-8 gap-y-2 rounded-2xl bg-cream/70 px-5 py-4 text-[14.5px] sm:grid-cols-3">
            <div>
              <dt className="text-gray-500">Örnek: {hours} saatlik tur</dt>
              <dd className="font-bold text-ink">{formatPrice(sample)}</dd>
            </div>
            <div>
              <dt className="text-gray-500">Rezervasyonda Ahoy Boat'a</dt>
              <dd className="font-bold text-ink">{formatPrice(Math.round(sample * DEPOSIT_OPTIONS[deposit].share))}</dd>
            </div>
            <div>
              <dt className="text-gray-500">Teknede sana</dt>
              <dd className="font-bold text-ink">{formatPrice(sample - Math.round(sample * DEPOSIT_OPTIONS[deposit].share))}</dd>
            </div>
          </dl>
        ) : null}
      </section>

      {deposit === "percent_20" ? (
        <section data-field="remainingMethods">
          <SectionTitle hint="Kalan %80 için. Birden fazla seçebilirsin.">Teknede ödemeyi nasıl alıyorsun?</SectionTitle>
          <OptionRows
            multiple
            ariaLabel="Teknede ödeme yolları"
            columns={3}
            error={!!fieldErrors.remainingMethods}
            selected={methods}
            onSelect={(m) => setMethods((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]))}
            options={ISTANBUL_PAYMENT_METHODS.map((value) => ({
              value,
              label: ISTANBUL_PAYMENT_METHOD_LABELS[value],
              icon: PAYMENT_METHOD_ICONS[value],
            }))}
          />
        </section>
      ) : null}

      <section data-field="cancellationPolicy">
        <SectionTitle hint="Misafir rezervasyondan önce bu koşulu görür.">İptal koşulun hangisi?</SectionTitle>
        <OptionRows
          ariaLabel="İptal koşulu"
          error={!!fieldErrors.cancellationPolicy}
          selected={policy ? [policy] : []}
          onSelect={setPolicy}
          options={ISTANBUL_CANCELLATION_POLICIES.map((value) => ({
            value,
            label: CANCELLATION_NAMES[value],
            description: istanbulCancellationText(value) ?? undefined,
          }))}
        />
      </section>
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
  const { schedule, conditions, payment } = profile;
  const serviceFee = profile.pricing?.serviceFee;
  const hourPrices = Object.entries(profile.pricing?.hourPrices ?? {}).filter((e): e is [string, number] => !!e[1]);
  return (
    <section className="rounded-card border border-gray-200 p-5 sm:p-7">
      <h2 className="text-[19px] font-bold tracking-[-0.01em] text-ink">İstanbul tur bilgileri</h2>
      <dl className="mt-2 divide-y divide-gray-200">
        <SummaryRow label="Kalkış limanı">{ports.length ? ports.join(" · ") : "Seçilmedi"}</SummaryRow>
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
        {hourPrices.length > 0 ? (
          <SummaryRow label="Süreye özel fiyatlar">
            {hourPrices.map(([hours, price]) => `${hours} saat ${formatPrice(price)}`).join(" · ")}
          </SummaryRow>
        ) : null}
        <SummaryRow label="Servis ücreti">
          {!serviceFee
            ? "Girilmedi"
            : !serviceFee.charged
              ? "Yok"
              : serviceFee.amount
                ? `${formatPrice(serviceFee.amount)} ${ISTANBUL_OFFER_UNIT_LABELS[serviceFee.unit ?? "booking"]}`
                : "Var, tutarı kaptan bildirir"}
        </SummaryRow>
        <SummaryRow label="Yemek menüleri">{offerLine(profile.menus)}</SummaryRow>
        <SummaryRow label="Paketler">{offerLine(profile.packages)}</SummaryRow>
        <SummaryRow label="Ekstra hizmetler">{offerLine(profile.extras)}</SummaryRow>
        <SummaryRow label="Teknede ödeme">
          {!payment
            ? "Girilmedi"
            : payment.remainingMethods.length > 0
              ? payment.remainingMethods.map((m) => ISTANBUL_PAYMENT_METHOD_LABELS[m]).join(" · ")
              : "Yok, tamamı rezervasyonda ödenir"}
        </SummaryRow>
      </dl>
    </section>
  );
}
