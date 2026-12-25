"use client";

import {
  CANCELLATION_POLICY_LABELS,
  CancellationPolicyType,
  CustomerInfoFieldType,
  CUSTOMER_INFO_FIELD_TYPE_LABELS,
  EXPERIENCE_CATEGORY_LABELS,
  EXPERIENCE_DIFFICULTY_LEVEL_LABELS,
  EXPERIENCE_PRICING_TYPE_LABELS,
  EXPERIENCE_PRODUCT_TYPE_LABELS,
  ExperienceCategory,
  ExperienceDTO,
  ExperienceDifficultyLevel,
  ExperiencePlanStep,
  ExperiencePricingType,
  ExperienceProductType,
  ExperienceStep,
  PICKUP_RADIUS_MAX_KM,
  PICKUP_RADIUS_MIN_KM,
  ValidationFieldError,
  planStepsOf,
} from "@ahoy/shared";
import { HotelSearch, LocationPicker, PickupMap, toOurPlace, type OurPlace } from "@ahoy/ui";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError, uploadToStorage } from "../../lib/api";
import { DateField } from "@ahoy/ui/panel/date-picker";
import { todayYmd } from "@ahoy/ui/panel/dates";
import { Button, Field, FieldError, Icon, Input, Label, Select, Textarea } from "../ds";
import { checkPhone, PhoneField, phoneExample, phoneFromStored, useCountryNames } from "../forms/PhoneField";
import { AgeGroupsEditor, ageRowsProblem, type AgeRow } from "./AgeGroupsEditor";
import { ChipInput } from "./ChipInput";
import { PlanPhotoPicker, PlanStepsEditor } from "./PlanStepsEditor";
import {
  DurationPicker,
  IdeaChips,
  MoneyInput,
  PickChips,
  PickTiles,
  Reveal,
  Stepper,
  TimesPicker,
  TwoWay,
} from "./fields";
import {
  ChoiceTiles,
  SectionTitle,
  StepShell,
  ToggleTile,
  UploadDropzone,
} from "./form-utils";
import {
  ACCESSIBILITY_OPTIONS,
  CANCELLATION_SENTENCES,
  CANCELLATION_TEXT,
  EQUIPMENT_OPTIONS,
  EXCLUDED_OPTIONS,
  GUEST_QUESTIONS,
  INCLUDED_OPTIONS,
  keywordIdeas,
  KNOW_OPTIONS,
  LANGUAGE_OPTIONS,
  NOT_ALLOWED_OPTIONS,
  SEASON_NAMES,
  TIER_PRESETS,
  TO_BRING_OPTIONS,
  planIdeas,
} from "./suggestions";

const MIN_AGES = [6, 8, 10, 12, 16, 18];
const PICKUP_RADII = [5, 10, 15, 20, 30, 50];
const CHILD_DISCOUNTS = [10, 20, 25, 50, 100];

type ZoneCenter = { lat: number; lng: number; name: string };
type AgePricing = "none" | "child" | "ages";

const AGE_PRICING_OPTIONS: { value: AgePricing; label: string; description: string }[] = [
  { value: "none", label: "Herkese aynı fiyat", description: "Yaş fark etmez" },
  { value: "child", label: "Çocuk indirimi", description: "Çocuklara tek bir indirim oranı" },
  { value: "ages", label: "Yaş gruplarına göre", description: "Her yaş aralığına ayrı fiyat" },
];

const TICKET_TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "Belirtilmedi" },
  { value: "mobile", label: "Mobil bilet" },
  { value: "printed", label: "Baskılı bilet" },
  { value: "both", label: "Her ikisi de" },
];

const DIFFICULTY_TEXT: Record<ExperienceDifficultyLevel, string> = {
  [ExperienceDifficultyLevel.EASY]: "Herkes katılabilir",
  [ExperienceDifficultyLevel.MEDIUM]: "Biraz hareket ister",
  [ExperienceDifficultyLevel.HARD]: "İyi kondisyon ister",
  [ExperienceDifficultyLevel.EXPERT]: "Deneyim şart",
};

const uniqueNumbers = (list: number[]) => [...new Set(list)].sort((a, b) => a - b);

export interface ExperienceStepProps {
  experience: ExperienceDTO;
  onSaved: (next: ExperienceDTO) => void;
  onNext: () => void;
}

/** Formda gösterilecek adımlar: kaptanın yazdıkları, yoksa eski "öne çıkanlar" maddeleri. */
const planOf = (experience: ExperienceDTO): ExperiencePlanStep[] => {
  const steps = planStepsOf(experience.planSteps);
  return steps.length ? steps : experience.highlights.map((title) => ({ title, text: null, photoUrl: null }));
};

function useStepSave(step: ExperienceStep) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<ValidationFieldError[]>([]);

  async function save(id: string, body: unknown, onSaved: (next: ExperienceDTO) => void) {
    setSaving(true);
    setError(null);
    setFieldErrors([]);
    try {
      const next = await api.updateExperienceStep(id, step, body);
      onSaved(next);
    } catch (err) {
      if (err instanceof ApiError && err.fields && err.fields.length > 0) {
        setFieldErrors(err.fields);
      } else {
        setError(err instanceof ApiError ? err.message : "Kaydedilemedi");
      }
    } finally {
      setSaving(false);
    }
  }

  return { saving, error, fieldErrors, save };
}

export function CategoryStep({ experience, onSaved, onNext }: ExperienceStepProps) {
  const [category, setCategory] = useState(experience.category ?? ExperienceCategory.BOAT_TOUR);
  const [secondaryCategories, setSecondaryCategories] = useState<ExperienceCategory[]>(
    experience.secondaryCategories
  );
  const [productType, setProductType] = useState(experience.productType ?? "");
  const { saving, error, fieldErrors, save } = useStepSave(ExperienceStep.CATEGORY);

  function toggleSecondary(key: ExperienceCategory) {
    setSecondaryCategories((prev) =>
      prev.includes(key) ? prev.filter((c) => c !== key) : [...prev, key]
    );
  }

  return (
    <StepShell
      title="Kategori"
      description="Deneyiminin türünü seç."
      error={error}
      fieldErrors={fieldErrors}
      footer={
        <Button size="lg"
          onClick={() =>
            void save(
              experience.id,
              { category, secondaryCategories, productType: productType || null },
              (next) => { onSaved(next); onNext(); }
            )
          }
          disabled={saving}
        >
          {saving ? "Kaydediliyor…" : "Kaydet ve ilerle"}
        </Button>
      }
    >
      <section>
        <SectionTitle>
          Kategori <span className="cp-label-req">*</span>
        </SectionTitle>
        <ChoiceTiles<ExperienceCategory>
          ariaLabel="Kategori"
          value={category}
          onChange={setCategory}
          options={Object.entries(EXPERIENCE_CATEGORY_LABELS).map(([key, label]) => ({
            value: key as ExperienceCategory,
            label,
          }))}
        />
      </section>
      <section>
        <SectionTitle
          optional
          hint="Vitrindeki ek kategori sayfalarında da listelenmesini istiyorsan seç."
        >
          İkincil kategoriler
        </SectionTitle>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {Object.entries(EXPERIENCE_CATEGORY_LABELS)
            .filter(([key]) => key !== category)
            .map(([key, label]) => (
              <ToggleTile
                key={key}
                on={secondaryCategories.includes(key as ExperienceCategory)}
                onToggle={() => toggleSecondary(key as ExperienceCategory)}
                label={label}
              />
            ))}
        </div>
      </section>
      <section>
        <SectionTitle>Program tipi</SectionTitle>
        <ChoiceTiles<ExperienceProductType | "">
          ariaLabel="Program tipi"
          value={productType as ExperienceProductType | ""}
          onChange={(v) => setProductType(v)}
          options={[
            { value: "" as const, label: "Belirtilmedi" },
            ...Object.entries(EXPERIENCE_PRODUCT_TYPE_LABELS).map(([key, label]) => ({
              value: key as ExperienceProductType,
              label,
            })),
          ]}
        />
      </section>
    </StepShell>
  );
}

export function TitleDescriptionStep({ experience, onSaved, onNext }: ExperienceStepProps) {
  const [title, setTitle] = useState(experience.title);
  const [shortDescription, setShortDescription] = useState(experience.shortDescription);
  const [fullDescription, setFullDescription] = useState(experience.fullDescription);
  // Eski deneyimlerde adım yok: "öne çıkanlar" maddeleri başlık olarak gelir.
  const [steps, setSteps] = useState<ExperiencePlanStep[]>(() => planOf(experience));
  const [keywords, setKeywords] = useState(experience.keywords);
  const [attempted, setAttempted] = useState(false);
  const { saving, error, fieldErrors, save } = useStepSave(ExperienceStep.TITLE_DESCRIPTION);

  const titleLen = title.trim().length;
  const shortLen = shortDescription.trim().length;
  const fullLen = fullDescription.trim().length;

  // Client-side validation mirrors the server Zod schema so we never POST
  // invalid data (which previously produced an opaque 400).
  const localErrors: Record<string, string> = {};
  if (titleLen < 10) localErrors.title = `En az 10 karakter gerekli (şu an: ${titleLen})`;
  else if (titleLen > 120) localErrors.title = "En fazla 120 karakter girilebilir";
  if (shortLen < 20)
    localErrors.shortDescription = `En az 20 karakter gerekli (şu an: ${shortLen})`;
  else if (shortLen > 300)
    localErrors.shortDescription = "En fazla 300 karakter girilebilir";
  if (fullLen < 100)
    localErrors.fullDescription = `En az 100 karakter gerekli (şu an: ${fullLen})`;
  if (steps.length === 0) localErrors.highlights = "En az bir adım yaz";

  const isValid = Object.keys(localErrors).length === 0;
  const errFor = (key: string) => (attempted ? localErrors[key] : undefined);
  const counterClass = (below: boolean) => (below ? "cp-error" : "cp-hint");

  function handleSubmit() {
    setAttempted(true);
    if (!isValid) {
      // Butonu alttaki çubukta; ilk hatalı alanı görünür yap.
      requestAnimationFrame(() =>
        document
          .querySelector('[aria-invalid="true"]')
          ?.scrollIntoView({ behavior: "smooth", block: "center" })
      );
      return;
    }
    void save(
      experience.id,
      {
        title,
        shortDescription,
        fullDescription,
        // Başlıklar eski listede de durur; açıklama ve fotoğraf planSteps'te.
        highlights: steps.map((s) => s.title),
        planSteps: steps,
        keywords,
      },
      (next) => {
        onSaved(next);
        onNext();
      }
    );
  }

  return (
    <StepShell
      title="Başlık & Açıklama"
      description="Başlık konum adıyla başlamalı (örn. Bodrum Gün Batımı Yelken Turu)."
      error={error}
      fieldErrors={fieldErrors}
      footer={
        <Button size="lg" onClick={handleSubmit} disabled={saving} aria-disabled={!isValid}>
          {saving ? "Kaydediliyor…" : "Kaydet ve ilerle"}
        </Button>
      }
    >
      <Field>
        <Label>Başlık *</Label>
        <Input
          value={title}
          placeholder="Örn. Bodrum gün batımı yelken turu"
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          error={!!errFor("title")}
        />
        <FieldError>{errFor("title")}</FieldError>
        <p className={counterClass(titleLen < 10)}>
          {titleLen} / 120{titleLen < 10 ? " (en az 10)" : ""}
        </p>
      </Field>
      <Field>
        <Label>Kısa açıklama *</Label>
        <Textarea
          rows={3}
          value={shortDescription}
          placeholder="Deneyimini bir iki cümleyle anlat."
          onChange={(e) => setShortDescription(e.target.value)}
          error={!!errFor("shortDescription")}
        />
        <FieldError>{errFor("shortDescription")}</FieldError>
        <p className={counterClass(shortLen < 20)}>
          {shortLen} / 300{shortLen < 20 ? " (en az 20)" : ""}
        </p>
      </Field>
      <Field>
        <Label>Tam açıklama *</Label>
        <Textarea
          rows={6}
          value={fullDescription}
          placeholder="Gün nasıl geçiyor? Nereden başlıyor, nerede mola veriliyor, misafiri neler bekliyor?"
          onChange={(e) => setFullDescription(e.target.value)}
          error={!!errFor("fullDescription")}
        />
        <FieldError>{errFor("fullDescription")}</FieldError>
        <p className={counterClass(fullLen < 100)}>
          {fullLen} / 5000{fullLen < 100 ? " (en az 100)" : ""}
        </p>
      </Field>
      <PlanStepsEditor
        value={steps}
        onChange={setSteps}
        ideas={planIdeas(experience.category)}
        error={errFor("highlights")}
      />
      <ChipInput
        label="Anahtar kelimeler"
        description="Misafirlerin seni bulmasına yardımcı olur. Hazır kelimelere dokun ya da kendin yaz."
        placeholder="Örn. Çeşme, yelken…"
        value={keywords}
        onChange={setKeywords}
        suggestions={keywordIdeas(experience.category)}
      />
    </StepShell>
  );
}

export function IncludedInfoStep({ experience, onSaved, onNext }: ExperienceStepProps) {
  const [included, setIncluded] = useState(experience.included);
  const [notIncluded, setNotIncluded] = useState(experience.notIncluded);
  const [toBring, setToBring] = useState(experience.toBring);
  const [notAllowed, setNotAllowed] = useState(experience.notAllowed);
  const [knowBeforeYouGo, setKnowBeforeYouGo] = useState(experience.knowBeforeYouGo);
  const [phone, setPhone] = useState(() => phoneFromStored(experience.emergencyContactPhone));
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [profilePhone, setProfilePhone] = useState<string | null>(null);
  const countryName = useCountryNames();
  const [difficultyLevel, setDifficultyLevel] = useState(experience.difficultyLevel ?? "");
  const { saving, error, fieldErrors, save } = useStepSave(ExperienceStep.INCLUDED_INFO);

  // "Profilimdeki numarayı kullan" düğmesi için; gelmezse düğme görünmez.
  useEffect(() => {
    api
      .getProfile()
      .then((res) => setProfilePhone(res.profile?.phone ?? null))
      .catch(() => {});
  }, []);

  function handleSave() {
    let emergencyContactPhone: string | null = null;
    if (phone.national.trim()) {
      const check = checkPhone(phone, countryName);
      if (!check.ok) {
        setPhoneError(check.error);
        document.getElementById("acil-telefon")?.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      emergencyContactPhone = check.value;
    }
    void save(
      experience.id,
      {
        included,
        notIncluded,
        toBring,
        notAllowed,
        knowBeforeYouGo,
        emergencyContactPhone,
        difficultyLevel: difficultyLevel || null,
      },
      (next) => {
        onSaved(next);
        onNext();
      }
    );
  }

  return (
    <StepShell
      title="Dahil / Hariç / Bilgilendirme"
      description="Uyanlara dokun; listede yoksa kendin ekle."
      error={error}
      fieldErrors={fieldErrors}
      footer={
        <Button size="lg" onClick={handleSave} disabled={saving}>
          {saving ? "Kaydediliyor…" : "Kaydet ve ilerle"}
        </Button>
      }
    >
      <PickTiles
        title="Fiyata dahil olanlar"
        required
        options={INCLUDED_OPTIONS}
        value={included}
        onChange={setIncluded}
        placeholder="Örn. Meyve tabağı"
      />
      <PickTiles
        title="Fiyata dahil olmayanlar"
        hint="Misafirin ayrıca ödeyeceği şeyler."
        options={EXCLUDED_OPTIONS}
        value={notIncluded}
        onChange={setNotIncluded}
        placeholder="Örn. Otopark"
      />
      <PickTiles
        title="Misafir yanında ne getirsin?"
        options={TO_BRING_OPTIONS}
        value={toBring}
        onChange={setToBring}
        placeholder="Örn. Deniz ayakkabısı"
      />
      <PickTiles
        title="İzin verilmeyenler"
        options={NOT_ALLOWED_OPTIONS}
        value={notAllowed}
        onChange={setNotAllowed}
        placeholder="Örn. Drone"
      />
      <PickTiles
        title="Gitmeden bilinmesi gerekenler"
        wide
        options={KNOW_OPTIONS}
        value={knowBeforeYouGo}
        onChange={setKnowBeforeYouGo}
        placeholder="Örn. Teknede tuvalet yok."
      />
      <section id="acil-telefon">
        <SectionTitle optional hint="Ülke kodunu seç, numarayı yaz. Sitede herkese açık gösterilmez.">
          Acil durum telefonu
        </SectionTitle>
        <PhoneField
          value={phone}
          error={!!phoneError}
          onChange={(next) => {
            setPhone(next);
            setPhoneError(null);
          }}
        />
        <FieldError>{phoneError}</FieldError>
        <div className="cp-exp-phonehelp mt-4">
          {phoneExample(phone.country) ? (
            <span className="cp-hint">Örnek: {phoneExample(phone.country)!.international}</span>
          ) : null}
          {profilePhone && !phone.national ? (
            <button type="button" className="cp-chip" onClick={() => setPhone(phoneFromStored(profilePhone))}>
              <Icon name="phone" className="cp-icon--sm" />
              Profilimdeki numarayı kullan
            </button>
          ) : null}
        </div>
      </section>
      <section>
        <SectionTitle>Zorluk seviyesi</SectionTitle>
        <ChoiceTiles<ExperienceDifficultyLevel | "">
          ariaLabel="Zorluk seviyesi"
          value={difficultyLevel as ExperienceDifficultyLevel | ""}
          onChange={(v) => setDifficultyLevel(v)}
          options={[
            { value: "" as const, label: "Belirtilmedi", description: "Sitede gösterilmez" },
            ...Object.entries(EXPERIENCE_DIFFICULTY_LEVEL_LABELS).map(([key, label]) => ({
              value: key as ExperienceDifficultyLevel,
              label,
              description: DIFFICULTY_TEXT[key as ExperienceDifficultyLevel],
            })),
          ]}
        />
      </section>
    </StepShell>
  );
}

export function LogisticsStep({ experience, onSaved, onNext }: ExperienceStepProps) {
  const [durationMinutes, setDurationMinutes] = useState(experience.durationMinutes);
  const [meetingPoint, setMeetingPoint] = useState(experience.meetingPoint);
  const [meetingPointLat, setMeetingPointLat] = useState(
    experience.meetingPointLat != null ? String(experience.meetingPointLat) : ""
  );
  const [meetingPointLng, setMeetingPointLng] = useState(
    experience.meetingPointLng != null ? String(experience.meetingPointLng) : ""
  );
  const [meetingTime, setMeetingTime] = useState(experience.meetingTime);
  const [isSameEndPoint, setIsSameEndPoint] = useState(experience.isSameEndPoint);
  const [endPoint, setEndPoint] = useState(experience.endPoint);
  const [languages, setLanguages] = useState(experience.languages.length ? experience.languages : ["Türkçe"]);
  const [minParticipants, setMinParticipants] = useState(experience.minParticipants);
  const [maxParticipants, setMaxParticipants] = useState(experience.maxParticipants);
  const [minAge, setMinAge] = useState(experience.minAge ?? 0);
  const [ticketType, setTicketType] = useState(experience.ticketType ?? "");
  const [requiredEquipment, setRequiredEquipment] = useState(experience.requiredEquipment);
  const [accessibilityInfo, setAccessibilityInfo] = useState(experience.accessibilityInfo ?? "");
  const [accessibilityOptions, setAccessibilityOptions] = useState<string[]>(
    experience.accessibilityOptions
  );
  const [pickupOffered, setPickupOffered] = useState(experience.pickupOffered);
  // Tek metin olarak saklanır; ekranda her bölge ayrı etiket.
  const [pickupAreas, setPickupAreas] = useState(() =>
    (experience.pickupAreas ?? "").split(/[,\n]/).map((a) => a.trim()).filter(Boolean)
  );
  const [byRadius, setByRadius] = useState(!!experience.pickupZone);
  const [byHotel, setByHotel] = useState(pickupAreas.length > 0);
  const [radiusKm, setRadiusKm] = useState(experience.pickupZone?.radiusKm ?? 10);
  // null: merkez buluşma noktasıdır ve onunla birlikte taşınır.
  const [zoneCenter, setZoneCenter] = useState<ZoneCenter | null>(() => {
    const zone = experience.pickupZone;
    return zone && zone.label !== null ? { lat: zone.latitude, lng: zone.longitude, name: zone.label } : null;
  });
  const [pickupError, setPickupError] = useState<string | null>(null);
  // Eksik tamamlanınca uyarı ekranda kalmasın.
  useEffect(() => setPickupError(null), [pickupOffered, byRadius, byHotel, pickupAreas, meetingPointLat]);
  const [pickupPaid, setPickupPaid] = useState(!!experience.pickupFee);
  const [pickupFee, setPickupFee] = useState(
    experience.pickupFee != null ? String(experience.pickupFee) : ""
  );
  const googleMapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const googleMapId = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID;
  const { saving, error, fieldErrors, save } = useStepSave(ExperienceStep.LOGISTICS);

  const meetingAt =
    meetingPointLat && meetingPointLng ? { lat: Number(meetingPointLat), lng: Number(meetingPointLng) } : null;
  const pickupCenter = zoneCenter ?? meetingAt;

  function handleSubmit() {
    const zoneOn = pickupOffered && byRadius;
    if (zoneOn && !pickupCenter) {
      setPickupError("Otelden alış mesafesi için önce buluşma noktasını haritada işaretle.");
      return;
    }
    if (pickupOffered && !byRadius && !(byHotel && pickupAreas.length)) {
      setPickupError("Misafiri nereden aldığını seç: haritada bir mesafe belirle ya da otel ve bölge ekle.");
      return;
    }
    setPickupError(null);
    void save(
      experience.id,
      {
        durationMinutes,
        meetingPoint,
        meetingPointLat: meetingPointLat ? Number(meetingPointLat) : null,
        meetingPointLng: meetingPointLng ? Number(meetingPointLng) : null,
        meetingTime,
        isSameEndPoint,
        endPoint: isSameEndPoint ? "" : endPoint,
        languages,
        minParticipants,
        maxParticipants,
        minAge: minAge || null,
        ticketType: ticketType || null,
        requiredEquipment,
        accessibilityInfo: accessibilityInfo || null,
        accessibilityOptions,
        pickupOffered,
        pickupAreas: (byHotel && pickupAreas.join(", ")) || null,
        pickupFee: pickupPaid && pickupFee ? Number(pickupFee) : null,
        pickupZone:
          zoneOn && pickupCenter
            ? {
                latitude: pickupCenter.lat,
                longitude: pickupCenter.lng,
                radiusKm,
                label: zoneCenter ? zoneCenter.name.trim() : null,
              }
            : null,
      },
      (next) => {
        onSaved(next);
        onNext();
      }
    );
  }

  const [knownLocations, setKnownLocations] = useState<string[]>([]);
  const [popularPlaces, setPopularPlaces] = useState<OurPlace[]>([]);
  useEffect(() => {
    api.getLocationSuggestions().then(setKnownLocations).catch(() => {});
    api
      .getPublicDestinations()
      .then((res) => setPopularPlaces(res.items.map(toOurPlace)))
      .catch(() => {});
  }, []);

  return (
    <StepShell title="Buluşma ve Katılım" description="Ne zaman, nerede buluşuyorsunuz, kaç kişi katılabilir?" error={pickupError ?? error} fieldErrors={fieldErrors}
      footer={
        <Button size="lg" onClick={handleSubmit} disabled={saving}>
          {saving ? "Kaydediliyor…" : "Kaydet ve ilerle"}
        </Button>
      }
    >
      <DurationPicker value={durationMinutes} onChange={setDurationMinutes} />
      <TimesPicker value={meetingTime} onChange={setMeetingTime} />
      <Field>
        <Label>Buluşma noktası *</Label>
        <p className="cp-exp-help">
          Haritada ara, dokun ya da işaretçiyi sürükle. Seçtiğin nokta misafirlere gösterilir.
        </p>
        <LocationPicker
          apiKey={googleMapsApiKey}
          mapId={googleMapId}
          knownLocations={knownLocations}
          popularPlaces={popularPlaces}
          value={{
            latitude: meetingPointLat ? Number(meetingPointLat) : null,
            longitude: meetingPointLng ? Number(meetingPointLng) : null,
            address: meetingPoint || null,
          }}
          onChange={(next) => {
            setMeetingPointLat(next.latitude != null ? String(next.latitude) : "");
            setMeetingPointLng(next.longitude != null ? String(next.longitude) : "");
            if (next.address != null) setMeetingPoint(next.address);
          }}
        />
        <Input
          value={meetingPoint}
          onChange={(e) => setMeetingPoint(e.target.value)}
          placeholder="Örn. Bodrum Marina, ana giriş kapısı"
          className="mt-2"
        />
      </Field>
      <TwoWay
        title="Deneyim nerede bitiyor?"
        value={isSameEndPoint}
        onChange={setIsSameEndPoint}
        yes="Buluşma noktasında"
        no="Başka bir yerde"
      />
      {!isSameEndPoint ? (
        <Field>
          <Label>Bitiş noktası</Label>
          <Input
            value={endPoint}
            onChange={(e) => setEndPoint(e.target.value)}
            placeholder="Örn. Yalıkavak Marina girişi"
          />
        </Field>
      ) : null}
      <TwoWay
        title="Misafiri otelinden alıyor musun?"
        value={pickupOffered}
        onChange={setPickupOffered}
        yes="Evet, alıyorum"
        no="Hayır"
      />
      {pickupOffered ? (
        <div className="cp-exp-sub">
          <section>
            <SectionTitle hint="İkisini birden de seçebilirsin.">Nereden alıyorsun?</SectionTitle>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ToggleTile on={byRadius} onToggle={() => setByRadius(!byRadius)} label="Haritada bir alanın içinden" />
              <ToggleTile on={byHotel} onToggle={() => setByHotel(!byHotel)} label="Seçtiğim otel ve bölgelerden" />
            </div>
          </section>
          {byRadius ? (
            <section>
              <SectionTitle
                hint={
                  pickupCenter
                    ? "Haritadaki dairenin içinde kalan otellerden alırsın. Merkezi değiştirmek için haritaya dokun ya da noktayı sürükle."
                    : "Önce yukarıda buluşma noktasını haritada işaretle; alan onun çevresinde açılır."
                }
              >
                Ne kadar uzağa gidiyorsun?
              </SectionTitle>
              <PickChips<number>
                ariaLabel="Alış mesafesi"
                value={radiusKm}
                onChange={setRadiusKm}
                options={uniqueNumbers([...PICKUP_RADII, radiusKm]).map((km) => ({ value: km, label: `${km} km` }))}
              />
              <div className="mt-4">
                <Stepper
                  label="Merkezden uzaklık"
                  unit="km"
                  min={PICKUP_RADIUS_MIN_KM}
                  max={PICKUP_RADIUS_MAX_KM}
                  value={radiusKm}
                  onChange={setRadiusKm}
                />
              </div>
              {pickupCenter ? (
                <div className="mt-4">
                  <PickupMap
                    apiKey={googleMapsApiKey}
                    mapId={googleMapId}
                    center={pickupCenter}
                    radiusKm={radiusKm}
                    onMove={(at, name) => setZoneCenter({ ...at, name: name ?? "" })}
                  />
                </div>
              ) : null}
              {zoneCenter ? (
                <div className="mt-4">
                  <Field>
                    <Label>Merkezin adı</Label>
                    <Input
                      value={zoneCenter.name}
                      maxLength={120}
                      placeholder="Örn. Bodrum merkez"
                      onChange={(e) => setZoneCenter({ ...zoneCenter, name: e.target.value })}
                    />
                  </Field>
                  <button type="button" className="cp-link mt-4" onClick={() => setZoneCenter(null)}>
                    Merkezi buluşma noktasına al
                  </button>
                </div>
              ) : null}
            </section>
          ) : null}
          {byHotel ? (
            <section>
              <SectionTitle hint="Otelin adını yaz, Google Haritalar listesinden seç. Bölge eklemek için adını yazıp Enter'a bas.">
                Oteller ve bölgeler
              </SectionTitle>
              <HotelSearch
                apiKey={googleMapsApiKey}
                label="Otel ya da bölge ekle"
                placeholder="Otel ya da bölge adı yaz…"
                near={pickupCenter}
                onAdd={(raw) => {
                  // Liste tek metin olarak virgülle saklanır.
                  const name = raw.replace(/\s*,\s*/g, " ").trim();
                  if (name) setPickupAreas((prev) => (prev.includes(name) ? prev : [...prev, name]));
                }}
              />
              {pickupAreas.length > 0 ? (
                <ul className="cp-exp-picked" aria-label="Eklenen oteller ve bölgeler">
                  {pickupAreas.map((name) => (
                    <li key={name} className="cp-exp-tagchip">
                      {name}
                      <button
                        type="button"
                        aria-label={`${name}: kaldır`}
                        onClick={() => setPickupAreas(pickupAreas.filter((a) => a !== name))}
                      >
                        <Icon name="x" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}
          <TwoWay
            title="Otelden alış ücretli mi?"
            value={pickupPaid}
            onChange={setPickupPaid}
            yes="Ek ücretli"
            no="Fiyata dahil"
          />
          {pickupPaid ? (
            <MoneyInput ariaLabel="Otelden alış ücreti" placeholder="Örn. 500" value={pickupFee} onChange={setPickupFee} />
          ) : null}
        </div>
      ) : null}
      <PickTiles
        title="Diller"
        hint="Deneyimi hangi dillerde anlatabiliyorsun?"
        required
        options={LANGUAGE_OPTIONS}
        value={languages}
        onChange={setLanguages}
        addLabel="Başka dil"
        placeholder="Örn. Japonca"
      />
      <section>
        <SectionTitle hint="En az sayıya ulaşılmazsa deneyim yapılmayabilir; en çok sayı grubun üst sınırıdır.">
          Kaç kişi katılabilir? <span className="cp-label-req">*</span>
        </SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          <Stepper
            label="En az"
            unit="kişi"
            min={1}
            max={500}
            value={minParticipants}
            onChange={(n) => {
              setMinParticipants(n);
              if (n > maxParticipants) setMaxParticipants(n);
            }}
          />
          <Stepper
            label="En çok"
            unit="kişi"
            min={1}
            max={500}
            value={maxParticipants}
            onChange={(n) => {
              setMaxParticipants(n);
              if (n < minParticipants) setMinParticipants(n);
            }}
          />
        </div>
      </section>
      <section>
        <SectionTitle>En küçük yaş</SectionTitle>
        <PickChips<number>
          ariaLabel="En küçük yaş"
          value={minAge}
          onChange={setMinAge}
          options={uniqueNumbers([0, ...MIN_AGES, experience.minAge ?? 0]).map((age) => ({
            value: age,
            label: age ? `${age}+` : "Yaş sınırı yok",
          }))}
        />
      </section>
      <section>
        <SectionTitle>Bilet türü</SectionTitle>
        <ChoiceTiles<string>
          columns={2}
          ariaLabel="Bilet türü"
          value={ticketType}
          onChange={setTicketType}
          options={TICKET_TYPE_OPTIONS}
        />
      </section>
      <PickTiles
        title="Gerekli ekipman ve beceriler"
        optional
        options={EQUIPMENT_OPTIONS}
        value={requiredEquipment}
        onChange={setRequiredEquipment}
        placeholder="Örn. Dalış bilgisayarı"
      />
      <PickTiles
        title="Erişilebilirlik"
        optional
        wide
        custom={false}
        options={ACCESSIBILITY_OPTIONS}
        value={accessibilityOptions}
        onChange={setAccessibilityOptions}
      />
      <Reveal label="Erişilebilirlik notu ekle" open={!!experience.accessibilityInfo}>
        <Field>
          <Label>Erişilebilirlik notu</Label>
          <Textarea
            rows={3}
            maxLength={1000}
            value={accessibilityInfo}
            onChange={(e) => setAccessibilityInfo(e.target.value)}
            placeholder="Örn. Tekneye iki basamakla çıkılıyor."
          />
        </Field>
      </Reveal>
      <CustomerInfoFieldBuilder experience={experience} onSaved={onSaved} />
    </StepShell>
  );
}

function CustomerInfoFieldBuilder({
  experience,
  onSaved,
}: {
  experience: ExperienceDTO;
  onSaved: (next: ExperienceDTO) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState("");
  const [fieldType, setFieldType] = useState<CustomerInfoFieldType>(CustomerInfoFieldType.TEXT);
  const [required, setRequired] = useState(false);
  const [options, setOptions] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fields = experience.customerInfoFields;

  /** Tek istek: bitince liste sunucudan geldiği gibi yenilenir. */
  async function run(key: string, failure: string, call: () => Promise<{ items: ExperienceDTO["customerInfoFields"] }>) {
    setBusy(key);
    setError(null);
    try {
      const { items } = await call();
      onSaved({ ...experience, customerInfoFields: items });
      return true;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : failure);
      return false;
    } finally {
      setBusy(null);
    }
  }

  const remove = (id: string) =>
    run(id, "Soru silinemedi", () => api.removeExperienceCustomerInfoField(experience.id, id));

  async function handleAdd() {
    if (label.trim().length < 2) {
      setError("Sorunun adı en az 2 karakter olmalı");
      return;
    }
    if (fieldType === CustomerInfoFieldType.DROPDOWN && options.length < 2) {
      setError("En az iki seçenek ekle");
      return;
    }
    const ok = await run("new", "Soru eklenemedi", () =>
      api.addExperienceCustomerInfoField(experience.id, {
        label: label.trim(),
        fieldType,
        required,
        options: fieldType === CustomerInfoFieldType.DROPDOWN ? options : [],
      })
    );
    if (!ok) return;
    setLabel("");
    setOptions([]);
    setRequired(false);
    setFieldType(CustomerInfoFieldType.TEXT);
    setAdding(false);
  }

  const own = fields.filter((f) => !GUEST_QUESTIONS.some((q) => q.label === f.label));

  return (
    <section>
      <SectionTitle optional hint="Rezervasyonda sorulur. Yalnız gerçekten ihtiyaç duyduğun bilgiyi seç.">
        Misafirden istenecek bilgiler
      </SectionTitle>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {GUEST_QUESTIONS.map((q) => {
          const current = fields.find((f) => f.label === q.label);
          return (
            <ToggleTile
              key={q.label}
              on={!!current}
              disabled={busy !== null}
              label={q.label}
              onToggle={() =>
                void (current
                  ? remove(current.id)
                  : run(q.label, "Soru eklenemedi", () =>
                      api.addExperienceCustomerInfoField(experience.id, {
                        label: q.label,
                        fieldType: q.fieldType,
                        required: false,
                        options: q.options ?? [],
                      })
                    ))
              }
            />
          );
        })}
        {!adding ? (
          <button type="button" className="cp-exp-tile cp-exp-tile--add" onClick={() => setAdding(true)}>
            <Icon name="plus" className="cp-icon--sm" />
            Kendi sorunu ekle
          </button>
        ) : null}
      </div>
      {own.length > 0 ? (
        <div className="mt-4">
          <ul className="cp-list cp-exp-items">
            {own.map((f) => (
              <li key={f.id} className="cp-exp-item flex items-center justify-between gap-3">
                <span className="min-w-0">
                  {f.label}{" "}
                  <span className="cp-exp-faint">
                    ({CUSTOMER_INFO_FIELD_TYPE_LABELS[f.fieldType]}
                    {f.required ? ", zorunlu" : ""})
                  </span>
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  icon="trash-2"
                  aria-label={`${f.label}: sil`}
                  disabled={busy !== null}
                  onClick={() => void remove(f.id)}
                />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {adding ? (
        <div className="cp-exp-sub mt-4">
          <Field>
            <Label>Sorun</Label>
            <Input
              autoFocus
              maxLength={120}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Örn. Ayakkabı numaran"
            />
          </Field>
          <section>
            <SectionTitle>Misafir nasıl cevaplasın?</SectionTitle>
            <ChoiceTiles<CustomerInfoFieldType>
              columns={2}
              ariaLabel="Cevap türü"
              value={fieldType}
              onChange={setFieldType}
              options={[
                { value: CustomerInfoFieldType.TEXT, label: "Yazarak" },
                { value: CustomerInfoFieldType.DROPDOWN, label: "Seçenekten seçerek" },
                { value: CustomerInfoFieldType.DATE, label: "Tarih seçerek" },
                { value: CustomerInfoFieldType.FILE, label: "Dosya yükleyerek" },
              ]}
            />
          </section>
          {fieldType === CustomerInfoFieldType.DROPDOWN ? (
            <ChipInput
              label="Seçenekler"
              placeholder="Örn. Evet, Hayır…"
              value={options}
              onChange={setOptions}
              suggestions={["Evet", "Hayır"]}
            />
          ) : null}
          <TwoWay title="Cevap zorunlu mu?" value={required} onChange={setRequired} yes="Zorunlu" no="İsteğe bağlı" />
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" size="sm" icon="plus" disabled={busy !== null} onClick={() => void handleAdd()}>
              {busy === "new" ? "Ekleniyor…" : "Soruyu ekle"}
            </Button>
            <button type="button" className="cp-link" onClick={() => setAdding(false)}>
              Vazgeç
            </button>
          </div>
        </div>
      ) : null}
      <FieldError>{error}</FieldError>
    </section>
  );
}

export function PricingStep({ experience, onSaved, onNext }: ExperienceStepProps) {
  const [basePrice, setBasePrice] = useState(String(experience.basePrice || ""));
  const [pricingType, setPricingType] = useState(experience.pricingType);
  const [childDiscountPercent, setChildDiscountPercent] = useState(experience.childDiscountPercent ?? 0);
  const [agePricing, setAgePricing] = useState<AgePricing>(
    experience.ageGroups.length ? "ages" : experience.childDiscountPercent ? "child" : "none"
  );
  const [ages, setAges] = useState<AgeRow[]>(() => experience.ageGroups.map((g) => ({ ...g, price: String(g.price) })));
  const [maxParticipants, setMaxParticipants] = useState(experience.maxParticipants);
  const [ageError, setAgeError] = useState<string | null>(null);
  useEffect(() => setAgeError(null), [ages, agePricing, pricingType]);
  const perGroup = pricingType === ExperiencePricingType.PER_GROUP;
  const { saving, error, fieldErrors, save } = useStepSave(ExperienceStep.PRICING);

  function handleSubmit() {
    const byAge = !perGroup && agePricing === "ages";
    const problem = byAge ? ageRowsProblem(ages) : null;
    setAgeError(problem);
    if (problem) return;
    void save(
      experience.id,
      {
        basePrice: Number(basePrice),
        // Every price on Ahoy is in Turkish lira.
        currency: "TRY",
        pricingType,
        childDiscountPercent: !perGroup && agePricing === "child" ? childDiscountPercent || null : null,
        ageGroups: byAge ? ages.map((g) => ({ ...g, price: Number(g.price) })) : [],
        ...(perGroup
          ? { maxParticipants, minParticipants: Math.min(experience.minParticipants, maxParticipants) }
          : {}),
        currencyLocked: false,
        displayCurrency: null,
      },
      (next) => {
        onSaved(next);
        onNext();
      }
    );
  }

  return (
    <StepShell title="Fiyatlandırma" description="Tüm fiyatlar Türk lirası (₺) olarak gösterilir." error={ageError ?? error} fieldErrors={fieldErrors}
      footer={
        <Button size="lg" onClick={handleSubmit} disabled={saving}>
          {saving ? "Kaydediliyor…" : "Kaydet ve ilerle"}
        </Button>
      }
    >
      <section>
        <SectionTitle>
          Fiyatlandırma tipi <span className="cp-label-req">*</span>
        </SectionTitle>
        <ChoiceTiles<ExperiencePricingType>
          columns={2}
          ariaLabel="Fiyatlandırma tipi"
          value={pricingType}
          onChange={setPricingType}
          options={Object.entries(EXPERIENCE_PRICING_TYPE_LABELS).map(([key, label]) => ({
            value: key as ExperiencePricingType,
            label,
            description:
              key === ExperiencePricingType.PER_GROUP
                ? "Belirlediğin kişi sayısına kadar tek fiyat"
                : "Fiyat katılan kişi sayısıyla çarpılır",
          }))}
        />
      </section>
      <section>
        <SectionTitle>
          {perGroup ? "Grup fiyatı" : "Kişi başı fiyat"} <span className="cp-label-req">*</span>
        </SectionTitle>
        <MoneyInput
          ariaLabel={perGroup ? "Grup fiyatı" : "Kişi başı fiyat"}
          placeholder="Örn. 1.500"
          suffix={perGroup ? "/ grup" : "/ kişi"}
          value={basePrice}
          onChange={setBasePrice}
        />
      </section>
      {perGroup ? (
        <section>
          <SectionTitle hint="Grup fiyatı bu sayıya kadar geçerlidir. Buluşma ve Katılım adımındaki en çok kişi sayısı da bununla değişir.">
            Bu fiyat en çok kaç kişi için? <span className="cp-label-req">*</span>
          </SectionTitle>
          <Stepper label="En çok" unit="kişi" min={1} max={500} value={maxParticipants} onChange={setMaxParticipants} />
        </section>
      ) : (
        // Grup fiyatında site yaşa göre fiyat uygulamaz (web: experienceFormat).
        <section>
          <SectionTitle optional>Yaşa göre fiyat</SectionTitle>
          <ChoiceTiles<AgePricing>
            ariaLabel="Yaşa göre fiyat"
            value={agePricing}
            onChange={setAgePricing}
            options={AGE_PRICING_OPTIONS}
          />
          {agePricing === "child" ? (
            <div className="mt-4">
              <PickChips<number>
                ariaLabel="Çocuk indirimi"
                value={childDiscountPercent}
                onChange={setChildDiscountPercent}
                options={uniqueNumbers([...CHILD_DISCOUNTS, experience.childDiscountPercent ?? CHILD_DISCOUNTS[0]!]).map((p) => ({
                  value: p,
                  label: p === 100 ? "Çocuklar ücretsiz" : `%${p}`,
                }))}
              />
            </div>
          ) : null}
          {agePricing === "ages" ? (
            <AgeGroupsEditor
              rows={ages}
              onChange={setAges}
              basePrice={basePrice}
              minAge={experience.minAge ?? 0}
              seasonal={experience.seasonalPricingRules.length > 0}
            />
          ) : null}
        </section>
      )}
      <SeasonalPricingBuilder experience={experience} onSaved={onSaved} />
    </StepShell>
  );
}

function SeasonalPricingBuilder({
  experience,
  onSaved,
}: {
  experience: ExperienceDTO;
  onSaved: (next: ExperienceDTO) => void;
}) {
  const [label, setLabel] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [price, setPrice] = useState("");
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleAdd() {
    if (!startDate || !endDate || !price) {
      setError("Başlangıç, bitiş ve fiyatı seç");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { items } = await api.addExperienceSeasonalPricingRule(experience.id, {
        label: label.trim() || undefined,
        startDate,
        endDate,
        price: Number(price),
      });
      onSaved({ ...experience, seasonalPricingRules: items });
      setLabel("");
      setStartDate("");
      setEndDate("");
      setPrice("");
      setAdding(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Kural eklenemedi");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(ruleId: string) {
    setRemovingId(ruleId);
    setError(null);
    try {
      const { items } = await api.removeExperienceSeasonalPricingRule(experience.id, ruleId);
      onSaved({ ...experience, seasonalPricingRules: items });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Kural silinemedi");
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <section>
      <SectionTitle optional hint="Belirli tarihlerde farklı bir fiyat uygula (örn. yüksek sezon, bayram).">
        Sezon fiyatları
      </SectionTitle>
      {experience.seasonalPricingRules.length > 0 ? (
        <ul className="cp-list cp-exp-items mb-4">
          {experience.seasonalPricingRules.map((r) => (
            <li key={r.id} className="cp-exp-item flex items-center justify-between gap-3">
              <span className="min-w-0">
                {r.label ? `${r.label}: ` : ""}
                {new Date(r.startDate).toLocaleDateString("tr-TR")} –{" "}
                {new Date(r.endDate).toLocaleDateString("tr-TR")} —{" "}
                <span className="cp-exp-strong">{r.price.toLocaleString("tr-TR")} ₺</span>
              </span>
              <Button
                variant="ghost"
                size="icon"
                icon="trash-2"
                aria-label="Sezon fiyatını sil"
                disabled={removingId === r.id}
                onClick={() => void handleRemove(r.id)}
              />
            </li>
          ))}
        </ul>
      ) : null}
      {adding ? (
        <div className="cp-exp-sub">
          <section>
            <SectionTitle>Dönemin adı</SectionTitle>
            <PickChips<string>
              ariaLabel="Dönemin adı"
              value={label}
              onChange={(name) => setLabel(name === label ? "" : name)}
              options={SEASON_NAMES.map((name) => ({ value: name, label: name }))}
            />
            <Input
              className="mt-4"
              aria-label="Dönemin adı"
              maxLength={120}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Ya da kendin yaz"
            />
          </section>
          <div className="cp-exp-grid grid gap-4 sm:grid-cols-2">
            <Field>
              <Label>Başlangıç</Label>
              <DateField
                label="Başlangıç"
                value={startDate}
                min={todayYmd()}
                onChange={(day) => {
                  setStartDate(day);
                  if (endDate && day > endDate) setEndDate("");
                }}
              />
            </Field>
            <Field>
              <Label>Bitiş</Label>
              <DateField key={startDate} label="Bitiş" value={endDate} min={startDate || todayYmd()} onChange={setEndDate} />
            </Field>
          </div>
          <section>
            <SectionTitle>Bu dönemdeki fiyat</SectionTitle>
            <MoneyInput ariaLabel="Bu dönemdeki fiyat" placeholder="Örn. 2.000" value={price} onChange={setPrice} />
          </section>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" size="sm" icon="plus" disabled={busy} onClick={() => void handleAdd()}>
              {busy ? "Ekleniyor…" : "Sezon fiyatını ekle"}
            </Button>
            <button type="button" className="cp-link" onClick={() => setAdding(false)}>
              Vazgeç
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="cp-exp-tile cp-exp-tile--add w-full" onClick={() => setAdding(true)}>
          <Icon name="plus" className="cp-icon--sm" />
          Sezon fiyatı ekle
        </button>
      )}
      <FieldError>{error}</FieldError>
    </section>
  );
}

export function CancellationStep({ experience, onSaved, onNext }: ExperienceStepProps) {
  const [cancellationPolicy, setCancellationPolicy] = useState(experience.cancellationPolicy);
  const [cancellationPolicyText, setCancellationPolicyText] = useState(
    experience.cancellationPolicyText ?? ""
  );
  const [tiers, setTiers] = useState(experience.cancellationTiers);
  const { saving, error, fieldErrors, save } = useStepSave(ExperienceStep.CANCELLATION);

  function addTier() {
    setTiers((prev) => {
      // Aynı gün iki kez eklenmesin: sıradaki boş kademeyi öner.
      const free = [7, 3, 1, 14, 30, 0].find((d) => !prev.some((t) => t.daysBefore === d));
      return [...prev, { daysBefore: free ?? 7, refundPercent: 50 }];
    });
  }

  function updateTier(index: number, patch: Partial<{ daysBefore: number; refundPercent: number }>) {
    setTiers((prev) => prev.map((t, i) => (i === index ? { ...t, ...patch } : t)));
  }

  function removeTier(index: number) {
    setTiers((prev) => prev.filter((_, i) => i !== index));
  }

  return (
    <StepShell
      title="İptal Politikası"
      description="Tam açıklamadaki iptal koşulları bu seçimle çelişmemeli."
      error={error}
      fieldErrors={fieldErrors}
      footer={
        <Button size="lg"
          onClick={() =>
            void save(
              experience.id,
              {
                cancellationPolicy,
                cancellationPolicyText:
                  cancellationPolicy === CancellationPolicyType.CUSTOM
                    ? cancellationPolicyText
                    : null,
                cancellationTiers: tiers,
              },
              (next) => { onSaved(next); onNext(); }
            )
          }
          disabled={saving}
        >
          {saving ? "Kaydediliyor…" : "Kaydet ve ilerle"}
        </Button>
      }
    >
      <section>
        <SectionTitle>
          İptal politikası <span className="cp-label-req">*</span>
        </SectionTitle>
        <ChoiceTiles<CancellationPolicyType>
          columns={2}
          ariaLabel="İptal politikası"
          value={cancellationPolicy}
          onChange={setCancellationPolicy}
          options={Object.entries(CANCELLATION_POLICY_LABELS).map(([key, label]) => ({
            value: key as CancellationPolicyType,
            label,
            description: CANCELLATION_TEXT[key as CancellationPolicyType],
          }))}
        />
      </section>
      {cancellationPolicy === CancellationPolicyType.CUSTOM ? (
        <Field>
          <Label>Özel iptal metni *</Label>
          <Textarea
            rows={4}
            maxLength={2000}
            value={cancellationPolicyText}
            onChange={(e) => setCancellationPolicyText(e.target.value)}
            placeholder="Koşullarını yaz ya da alttaki cümlelere dokun."
          />
          <IdeaChips
            label="Dokun, metne eklensin:"
            ideas={CANCELLATION_SENTENCES.filter((line) => !cancellationPolicyText.includes(line))}
            onPick={(line) => setCancellationPolicyText((text) => (text.trim() ? `${text.trim()} ${line}` : line))}
          />
        </Field>
      ) : null}
      <section>
        <SectionTitle optional hint="İptal ne kadar erken olursa o kadar çok iade etmek istiyorsan kullan.">
          Kademeli iade
        </SectionTitle>
        {tiers.length === 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {TIER_PRESETS.map((preset) => (
              <button key={preset.label} type="button" className="cp-exp-tile" onClick={() => setTiers(preset.tiers)}>
                <span>{preset.label}</span>
                {preset.tiers.map((t) => (
                  <span key={t.daysBefore} className="cp-exp-tile-text">
                    {t.daysBefore} gün önce: %{t.refundPercent}
                  </span>
                ))}
              </button>
            ))}
          </div>
        ) : (
          <ul className="space-y-3">
            {tiers.map((tier, i) => (
              <li key={i} className="cp-exp-tier">
                <Select
                  aria-label={`${i + 1}. kademe: ne zamana kadar`}
                  value={String(tier.daysBefore)}
                  onChange={(e) => updateTier(i, { daysBefore: Number(e.target.value) })}
                >
                  {uniqueNumbers([0, 1, 2, 3, 5, 7, 10, 14, 21, 30, 60, tier.daysBefore]).map((d) => (
                    <option key={d} value={d}>
                      {d === 0 ? "Son 24 saat" : `En geç ${d} gün önce`}
                    </option>
                  ))}
                </Select>
                <Select
                  aria-label={`${i + 1}. kademe: iade oranı`}
                  value={String(tier.refundPercent)}
                  onChange={(e) => updateTier(i, { refundPercent: Number(e.target.value) })}
                >
                  {uniqueNumbers([0, 10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90, 100, tier.refundPercent])
                    .reverse()
                    .map((p) => (
                      <option key={p} value={p}>
                        {p === 0 ? "İade yok" : `%${p} iade`}
                      </option>
                    ))}
                </Select>
                <Button
                  variant="ghost"
                  size="icon"
                  icon="trash-2"
                  aria-label={`${i + 1}. kademeyi sil`}
                  onClick={() => removeTier(i)}
                />
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4">
          <Button variant="secondary" size="sm" icon="plus" onClick={addTier}>
            Kademe ekle
          </Button>
        </div>
      </section>
    </StepShell>
  );
}

export function MediaStep({ experience, onSaved }: ExperienceStepProps) {
  const router = useRouter();
  const [videoUrl, setVideoUrl] = useState(experience.videoUrl ?? "");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removingUrl, setRemovingUrl] = useState<string | null>(null);
  const { saving, error: saveError, fieldErrors, save } = useStepSave(ExperienceStep.MEDIA);
  // Adımların fotoğrafı: seçim bu adımdaki düğmeyle birlikte kaydedilir.
  const [picks, setPicks] = useState<(string | null)[]>(() => planOf(experience).map((s) => s.photoUrl));
  const ownPhotos = [experience.coverPhotoUrl, ...experience.photoUrls].filter(
    (url, i, all) => url && all.indexOf(url) === i
  );
  // Silinen fotoğraf seçili kalmaz.
  const planSteps = planOf(experience).map((s, i) => {
    const url = picks[i] ?? null;
    return { ...s, photoUrl: url && ownPhotos.includes(url) ? url : null };
  });

  async function handleUpload(file: File, asCover?: boolean) {
    setUploading(true);
    setError(null);
    try {
      const upload = await api.experiencePhotoUploadUrl(experience.id, file.name);
      await uploadToStorage(upload, file);
      const next = await api.registerExperiencePhoto(experience.id, {
        storagePath: upload.path,
        asCover,
      });
      onSaved(next);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Fotoğraf yüklenemedi");
    } finally {
      setUploading(false);
    }
  }

  async function handleRemovePhoto(url: string) {
    setRemovingUrl(url);
    setError(null);
    try {
      const next = await api.deleteExperiencePhoto(experience.id, url);
      onSaved(next);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Fotoğraf silinemedi");
    } finally {
      setRemovingUrl(null);
    }
  }

  function handleSubmitForReview() {
    void save(
      experience.id,
      {
        coverPhotoUrl: experience.coverPhotoUrl,
        photoUrls: experience.photoUrls,
        videoUrl: videoUrl || null,
        planSteps,
      },
      async (next) => {
        onSaved(next);
        setSubmitting(true);
        setError(null);
        try {
          const submitted = await api.submitExperience(experience.id);
          onSaved(submitted);
          router.push("/deneyimlerim");
        } catch (err) {
          setError(err instanceof ApiError ? err.message : "İncelemeye gönderilemedi");
        } finally {
          setSubmitting(false);
        }
      }
    );
  }

  return (
    <StepShell
      title="Medya"
      description="Kapak fotoğrafı zorunlu. Galeri için en az 5 foto önerilir."
      error={error || saveError}
      fieldErrors={fieldErrors}
      footer={
        <Button size="lg"
          onClick={handleSubmitForReview}
          disabled={saving || submitting || !experience.coverPhotoUrl}
        >
          {saving ? "Kaydediliyor…" : submitting ? "Gönderiliyor…" : "İncelemeye Gönder"}
        </Button>
      }
    >
      <section>
        <SectionTitle hint="Deneyimin vitrinde bu fotoğrafla görünür.">
          Kapak fotoğrafı <span className="cp-label-req">*</span>
        </SectionTitle>
        {experience.coverPhotoUrl ? (
          <figure className="cp-exp-photo is-cover mb-4">
            {/* Supabase'den gelen uzak URL; next/image için domain yapılandırması gerektirmesin diye <img>. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={experience.coverPhotoUrl} alt="Kapak" />
            <span className="cp-exp-photo-tag">Kapak fotoğrafı</span>
            <button
              type="button"
              aria-label="Kapak fotoğrafını sil"
              disabled={removingUrl === experience.coverPhotoUrl}
              onClick={() => void handleRemovePhoto(experience.coverPhotoUrl)}
              className="cp-exp-photo-x"
            >
              <Icon name="x" />
            </button>
          </figure>
        ) : null}
        <UploadDropzone
          accept="image/*"
          compact={!!experience.coverPhotoUrl}
          busy={uploading}
          title={experience.coverPhotoUrl ? "Kapak fotoğrafını değiştir" : "Kapak fotoğrafını buraya sürükle"}
          hint={experience.coverPhotoUrl ? undefined : "Ya da bilgisayarından seç. Yatay ve aydınlık bir fotoğraf en iyi sonucu verir."}
          buttonLabel="Fotoğraf seç"
          onFiles={(files) => {
            const file = files[0];
            if (file) void handleUpload(file, true);
          }}
        />
      </section>

      <section className="cp-exp-divider">
        <SectionTitle hint="Galeri için en az 5 fotoğraf önerilir.">Galeri</SectionTitle>
        {experience.photoUrls.length > 0 ? (
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {experience.photoUrls.map((url) => (
              <figure key={url} className="cp-exp-photo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="" />
                <button
                  type="button"
                  aria-label="Fotoğrafı sil"
                  disabled={removingUrl === url}
                  onClick={() => void handleRemovePhoto(url)}
                  className="cp-exp-photo-x"
                >
                  <Icon name="x" />
                </button>
              </figure>
            ))}
          </div>
        ) : null}
        <UploadDropzone
          accept="image/*"
          multiple
          compact
          busy={uploading}
          title="Galeriye fotoğraf ekle"
          hint="Birden fazla fotoğrafı aynı anda seçebilirsin."
          buttonLabel="Fotoğraf seç"
          onFiles={async (files) => {
            for (const file of files) {
              await handleUpload(file, false);
            }
          }}
        />
      </section>

      <PlanPhotoPicker
        steps={planSteps}
        photos={ownPhotos}
        onPick={(index, url) => setPicks(planSteps.map((s, i) => (i === index ? url : s.photoUrl)))}
      />

      <Field>
        <Label>Video URL (opsiyonel)</Label>
        <Input value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="Örn. https://www.youtube.com/watch?v=…" />
      </Field>

    </StepShell>
  );
}

export const EXPERIENCE_STEP_COMPONENTS = {
  CATEGORY: CategoryStep,
  TITLE_DESCRIPTION: TitleDescriptionStep,
  INCLUDED_INFO: IncludedInfoStep,
  LOGISTICS: LogisticsStep,
  PRICING: PricingStep,
  CANCELLATION: CancellationStep,
  MEDIA: MediaStep,
} as const;
