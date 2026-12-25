"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ageRangeText,
  CANCELLATION_POLICY_LABELS,
  EXPERIENCE_CATEGORY_LABELS,
  EXPERIENCE_PRICING_TYPE_LABELS,
} from "@ahoy/shared";
import { Alert, Icon, PageHeader, Section, SkeletonRows, StatusTag } from "@ahoy/ui/panel";
import { api } from "../../../lib/api";
import { dateTr, experienceStatus, moneyTr } from "../../../lib/labels";
import { useLoad } from "../../../lib/use-list";
import { TranslationSection } from "../../../components/TranslationSection";
import { useAdminCan } from "../../../lib/admin-role";
import { ExperienceActions } from "../../../components/ExperienceActions";
import { Fact, FactBox, LongFact } from "../../../components/Facts";

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h > 0 ? `${h} saat` : "", m > 0 ? `${m} dk` : ""].filter(Boolean).join(" ") || "—";
}
const label = (map: Record<string, string>, key: string | null) => (key ? (map[key] ?? key) : "—");

export default function ExperienceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, reload } = useLoad(id, () => api.getExperience(id));
  const can = useAdminCan();
  if (error && !data) return <Alert>{error}</Alert>;
  if (!data) return <SkeletonRows count={5} />;

  const e = data.experience;
  const st = experienceStatus(e.status);
  // Kaptanın yazdığı adımlar; eski deneyimlerde yalnız başlıklar (öne çıkanlar) vardır.
  const plan = e.planSteps?.length ? e.planSteps.map((s) => (s.text ? `${s.title}: ${s.text}` : s.title)) : e.highlights;
  const lists = [
    ["Neler yapacaksın?", plan],
    ["Fiyata dahil", e.included],
    ["Fiyata dahil değil", e.notIncluded],
    ["Yanında getir", e.toBring],
    ["İzin verilmeyenler", e.notAllowed],
    ["Bilmen gerekenler", e.knowBeforeYouGo],
    ["Gerekli ekipman", e.requiredEquipment],
  ] as const;
  const photos = [...new Set([e.coverPhotoUrl, ...e.photoUrls].filter(Boolean))];

  return (
    <>
      <Link href="/experiences" className="cp-link mb-3">
        <Icon name="arrow-left" className="cp-icon--sm" />
        Deneyimler
      </Link>
      <PageHeader
        eyebrow={
          <span className="flex flex-wrap items-center gap-2">
            <StatusTag tone={st.tone}>{st.label}</StatusTag>
            {label(EXPERIENCE_CATEGORY_LABELS, e.category)}
          </span>
        }
        title={e.title || "İsimsiz taslak"}
        actions={<ExperienceActions experience={e} onChanged={reload} />}
      />
      {e.reviewNote ? (
        <Alert variant="warning" className="mb-6">
          Son not{e.reviewedAt ? ` (${dateTr(e.reviewedAt)})` : ""}: {e.reviewNote}
        </Alert>
      ) : null}
      <div className="cp-split">
        <div className="min-w-0">
          <Section title={`Fotoğraflar (${photos.length})`}>
            {photos.length === 0 ? (
              <p className="cp-admin-text">Fotoğraf yüklenmemiş.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {photos.map((url) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={url} src={url} alt="" loading="lazy" className="aspect-[4/3] w-full rounded-[12px] object-cover" />
                ))}
              </div>
            )}
          </Section>
          <Section title="Tanıtım">
            <dl className="space-y-4">
              <LongFact label="Kısa açıklama" value={e.shortDescription || "—"} />
              <LongFact label="Açıklama" value={e.fullDescription || "—"} />
              {lists.map(([title, items]) => (
                <LongFact key={title} label={title} value={items.join("\n")} />
              ))}
              <LongFact label="Erişilebilirlik" value={e.accessibilityInfo} />
              <LongFact label="İptal koşulu notu" value={e.cancellationPolicyText} />
            </dl>
          </Section>
          <TranslationSection type="experiences" id={id} version={e.status} canEdit={can("experiences.moderate")} />
        </div>
        <aside className="space-y-4">
          <FactBox title="Plan ve fiyat">
            <Fact label="Fiyat">
              {moneyTr(Number(e.basePrice), e.currency)}, {label(EXPERIENCE_PRICING_TYPE_LABELS, e.pricingType).toLocaleLowerCase("tr-TR")}
            </Fact>
            {e.childDiscountPercent ? <Fact label="Çocuk indirimi">%{e.childDiscountPercent}</Fact> : null}
            {e.pricingType === "PER_PERSON"
              ? (e.ageGroups ?? []).map((g) => (
                  <Fact key={g.minAge} label={`${ageRangeText(g)} yaş`}>
                    {g.price ? moneyTr(g.price, e.currency) : "Ücretsiz"}
                  </Fact>
                ))
              : null}
            <Fact label="Süre">{formatDuration(e.durationMinutes)}</Fact>
            <Fact label="Katılımcı">
              {e.minParticipants}–{e.maxParticipants} kişi
            </Fact>
            {e.minAge ? <Fact label="En küçük yaş">{e.minAge}</Fact> : null}
            <Fact label="Buluşma yeri">{e.meetingPoint || "—"}</Fact>
            <Fact label="Buluşma saati">{e.meetingTime || "—"}</Fact>
            <Fact label="Bitiş yeri">{e.isSameEndPoint ? "Buluşma yeriyle aynı" : e.endPoint || "—"}</Fact>
            {e.pickupOffered ? (
              <Fact label="Otelden alış">
                {[
                  e.pickupZone
                    ? `${e.pickupZone.label === null ? "Buluşma noktasının" : e.pickupZone.label || "Seçilen merkezin"} ${e.pickupZone.radiusKm} km çevresi`
                    : null,
                  e.pickupAreas,
                  e.pickupFee ? `${moneyTr(Number(e.pickupFee), e.currency)} ek ücret` : "fiyata dahil",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Fact>
            ) : null}
            <Fact label="Diller">{e.languages.join(", ") || "—"}</Fact>
            <Fact label="İptal koşulu">{label(CANCELLATION_POLICY_LABELS, e.cancellationPolicy)}</Fact>
          </FactBox>
          <FactBox title="Kaptan">
            <Fact label="Ad soyad">{e.captain.fullName ?? "—"}</Fact>
            <Fact label="E-posta">{e.captain.email ?? "—"}</Fact>
            <Fact label="Telefon">{e.captain.phone ?? "—"}</Fact>
            {e.emergencyContactPhone ? <Fact label="Acil durum telefonu">{e.emergencyContactPhone}</Fact> : null}
          </FactBox>
        </aside>
      </div>
    </>
  );
}
