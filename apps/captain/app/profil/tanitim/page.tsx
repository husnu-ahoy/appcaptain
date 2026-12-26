"use client";

import { CAPTAIN_QUESTION_ORDER, type CaptainQuestion, type CaptainStory, type CaptainStoryInput } from "@ahoy/shared";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon, PageHeader } from "../../../components/ds";
import { AppShell } from "../../../components/layout/AppShell";
import { LoadingScreen } from "../../../components/loading-screen";
import { DECADE_NAMES, LANGUAGE_NAMES, QUESTIONS } from "../../../components/profile/captain-questions";
import { ProfileTabs } from "../../../components/profile/ProfileTabs";
import { StoryDialog, type StoryField } from "../../../components/profile/StoryDialog";
import { Alert } from "../../../components/ui";
import { api } from "../../../lib/api";
import { useProfile } from "../../../lib/hooks";

const EMPTY: CaptainStory = { about: null, answers: {} };

function answerText({ answers }: CaptainStory, key: CaptainQuestion): string | null {
  if (key === "languages") return answers.languages?.map((code) => LANGUAGE_NAMES[code]).join(", ") ?? null;
  if (key === "bornDecade") return answers.bornDecade ? DECADE_NAMES[answers.bornDecade] : null;
  const value = answers[key];
  return value == null ? null : String(value);
}

function StoryPage() {
  const { data: profile, loading, error } = useProfile();
  const [story, setStory] = useState<CaptainStory>(EMPTY);
  const [open, setOpen] = useState<StoryField | null>(null);
  const [photoFailed, setPhotoFailed] = useState(false);

  useEffect(() => {
    if (profile) setStory(profile.story ?? EMPTY);
  }, [profile]);

  async function save(patch: CaptainStoryInput) {
    const { profile: next } = await api.updateStory(patch);
    setStory(next.story);
  }

  if (loading) return <LoadingScreen fullScreen={false} label="Profilin yükleniyor…" />;

  const firstName = profile?.fullName?.trim().split(/\s+/)[0] || "Kaptan";
  const answered = CAPTAIN_QUESTION_ORDER.filter((key) => answerText(story, key) !== null).length;

  return (
    <>
      <ProfileTabs active="story" />
      {error ? (
        <div className="cp-section-gap">
          <Alert>{error}</Alert>
        </div>
      ) : null}

      <div className="cp-prof">
        <aside className="cp-prof-side">
          <div className="cp-prof-photo">
            {profile?.avatarUrl && !photoFailed ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatarUrl} alt="Kaptan fotoğrafın" onError={() => setPhotoFailed(true)} />
            ) : (
              <span aria-hidden>{firstName.charAt(0).toLocaleUpperCase("tr-TR")}</span>
            )}
            <Link href="/profil/bilgiler" className="cp-btn cp-btn--secondary cp-btn--sm cp-prof-photo-btn">
              <Icon name="camera" />
              {profile?.avatarUrl ? "Değiştir" : "Ekle"}
            </Link>
          </div>
          <p className="cp-prof-name">{firstName}</p>
          <p className="cp-prof-side-text">Misafirler bu bölümde yalnızca adını, fotoğrafını ve cevaplarını görür. Telefonun ve e-postan, rezervasyonu onaylayınca o misafirle paylaşılır.</p>
        </aside>

        <div className="cp-prof-main">
          <PageHeader
            title="Misafir profilim"
            lead="Misafirler denize kiminle çıkacağını bilmek ister. Cevapların teknelerinin sayfasında, “Kaptanınla tanış” bölümünde görünür. Hepsi isteğe bağlı."
          />

          <section aria-labelledby="hakkimda">
            <h2 className="cp-section-title" id="hakkimda">
              Hakkımda
            </h2>
            <button type="button" className={story.about ? "cp-prof-about" : "cp-prof-about is-empty"} onClick={() => setOpen("about")}>
              <span>{story.about ?? "Denize nasıl başladığını ve teknende bir günün nasıl geçtiğini birkaç cümleyle anlat."}</span>
              <span className="cp-link">{story.about ? "Düzenle" : "Tanıtım yaz"}</span>
            </button>
          </section>

          <section aria-labelledby="sorular" className="cp-prof-questions">
            <div className="cp-prof-head">
              <h2 className="cp-section-title" id="sorular">
                Misafirler seni tanısın
              </h2>
              <span className="cp-prof-done">
                {answered} / {CAPTAIN_QUESTION_ORDER.length} cevaplandı
              </span>
            </div>
            <ul className="cp-prof-list">
              {CAPTAIN_QUESTION_ORDER.map((key) => {
                const value = answerText(story, key);
                return (
                  <li key={key}>
                    <button type="button" className={value ? "cp-prof-row is-done" : "cp-prof-row"} onClick={() => setOpen(key)}>
                      <Icon name={QUESTIONS[key].icon} className="cp-icon--lg" />
                      <span className="cp-prof-row-text">
                        <span className="cp-prof-row-label">{QUESTIONS[key].label}</span>
                        {value ? <span className="cp-prof-row-value">{value}</span> : null}
                      </span>
                      <Icon name={value ? "pencil" : "plus"} className="cp-icon--sm" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>

      {open ? <StoryDialog key={open} field={open} story={story} onSave={save} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

export default function CaptainStoryPage() {
  return (
    <AppShell active="story">
      <StoryPage />
    </AppShell>
  );
}
