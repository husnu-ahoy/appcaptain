"use client";

import { useState } from "react";
import { Alert, Button, EmptyState, Field, Input, Modal, PageHeader, SkeletonRows, Textarea } from "@ahoy/ui/panel";
import { ApiError } from "../lib/api";
import { useLoad } from "../lib/use-list";
import { confirmDialog, notify } from "./dialogs";

export interface TemplateDraft {
  id?: string;
  name: string;
  /** Destek şablonunda kategori, e-posta şablonunda tür. */
  group: string;
  /** Yalnızca e-posta şablonlarında. */
  subject?: string;
  body: string;
}

/** Destek yanıtı ve e-posta şablonlarının ortak ekranı: liste, ekle, düzenle, sil. */
export function TemplateManager({
  title,
  groupLabel,
  groups,
  freeGroup = false,
  withSubject = false,
  starters = [],
  load,
  save,
  remove,
}: {
  title: string;
  groupLabel: string;
  groups: { value: string; label: string }[];
  /** Grup elle de yazılabilir (öneri listesiyle). */
  freeGroup?: boolean;
  withSubject?: boolean;
  starters?: TemplateDraft[];
  load: () => Promise<TemplateDraft[]>;
  save: (draft: TemplateDraft) => Promise<unknown>;
  remove: (id: string) => Promise<unknown>;
}) {
  const { data, error, reload } = useLoad(title, load);
  const [draft, setDraft] = useState<TemplateDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const label = (value: string) => groups.find((g) => g.value === value)?.label ?? value;
  const empty: TemplateDraft = { name: "", group: groups[0]?.value ?? "", subject: withSubject ? "" : undefined, body: "" };
  const ready = !!draft && draft.name.trim() !== "" && draft.body.trim() !== "" && (!withSubject || !!draft.subject?.trim());
  const missing = starters.filter((s) => !data?.some((t) => t.name === s.name));

  async function submit() {
    if (!draft || !ready) return;
    setBusy(true);
    try {
      await save(draft);
      notify("Şablon kaydedildi.", "success");
      setDraft(null);
      reload();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Şablon kaydedilemedi.");
    } finally {
      setBusy(false);
    }
  }
  async function drop(t: TemplateDraft) {
    if (!t.id || !(await confirmDialog({ title: "Şablonu sil", text: t.name, confirmLabel: "Sil", danger: true }))) return;
    try {
      await remove(t.id);
      reload();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Şablon silinemedi.");
    }
  }

  return (
    <>
      <PageHeader title={title} actions={<Button onClick={() => setDraft(empty)}>Yeni şablon</Button>} />
      {error ? <Alert>{error}</Alert> : null}
      {!data && !error ? <SkeletonRows count={4} /> : null}
      {data?.length === 0 ? <EmptyState title="Henüz şablon yok" /> : null}
      {data && data.length > 0 ? (
        <ul className="cp-list">
          {data.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div className="min-w-0 flex-1 basis-64">
                <p className="font-semibold">{t.name}</p>
                <p className="cp-admin-stat-label">{[t.group ? label(t.group) : null, t.subject].filter(Boolean).join(" · ")}</p>
                <p className="cp-admin-text mt-1 line-clamp-2 whitespace-pre-line">{t.body}</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => setDraft(t)}>
                  Düzenle
                </Button>
                <Button size="sm" variant="danger" onClick={() => void drop(t)}>
                  Sil
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {data && missing.length > 0 ? (
        <div className="mt-10">
          <h2 className="cp-admin-h mb-3">Hazır şablonlar</h2>
          <div className="flex flex-wrap gap-2">
            {missing.map((s) => (
              <Button key={s.name} size="sm" variant="secondary" icon="plus" onClick={() => setDraft({ ...s })}>
                {s.name}
              </Button>
            ))}
          </div>
        </div>
      ) : null}
      <Modal
        open={draft !== null}
        onClose={() => setDraft(null)}
        title={draft?.id ? "Şablonu düzenle" : "Yeni şablon"}
        footer={
          <Button loading={busy} disabled={!ready} onClick={() => void submit()}>
            Kaydet
          </Button>
        }
      >
        {draft ? (
          <div className="space-y-4">
            <Field label="Şablon adı">
              <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <Field label={groupLabel}>
              {freeGroup ? (
                <Input list="template-groups" value={draft.group} onChange={(e) => setDraft({ ...draft, group: e.target.value })} />
              ) : (
                <select value={draft.group} onChange={(e) => setDraft({ ...draft, group: e.target.value })} className="cp-input">
                  {groups.map((g) => (
                    <option key={g.value} value={g.value}>
                      {g.label}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            {freeGroup ? (
              <datalist id="template-groups">
                {groups.map((g) => (
                  <option key={g.value} value={g.value} />
                ))}
              </datalist>
            ) : null}
            {withSubject ? (
              <Field label="E-posta konusu">
                <Input value={draft.subject ?? ""} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} />
              </Field>
            ) : null}
            <Field label="Metin">
              <Textarea rows={8} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
            </Field>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
