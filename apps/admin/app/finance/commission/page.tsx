"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert, Button, Field, Input, Modal, PageHeader, Section, SkeletonRows } from "@ahoy/ui/panel";
import { api, ApiError } from "../../../lib/api";
import { useAdminCan } from "../../../lib/admin-role";
import { useLoad } from "../../../lib/use-list";
import { confirmDialog, notify } from "../../../components/dialogs";
import { Stats } from "../../../components/Facts";

export default function CommissionPage() {
  const manages = useAdminCan()("finance.manage");
  const { data, error, reload } = useLoad("rates", () => api.getCommissionRates());
  /** Açık düzenleme: genel oran ya da bir kaptanın oranı. */
  const [edit, setEdit] = useState<{ ownerId: string | null; title: string } | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);

  if (error && !data) return <Alert>{error}</Alert>;
  if (!data) return <SkeletonRows count={4} />;
  const rate = Number(value.replace(",", "."));
  const valid = value.trim() !== "" && rate >= 0 && rate <= 100;
  const differs = data.globalRate !== data.appliedRate || data.overrides.length > 0;

  function open(ownerId: string | null, title: string, current: number) {
    setValue(String(current));
    setEdit({ ownerId, title });
  }
  async function save() {
    if (!edit || !valid) return;
    setBusy(true);
    try {
      if (edit.ownerId) await api.setOwnerCommission(edit.ownerId, rate);
      else await api.setGlobalCommission(rate);
      notify("Oran kaydedildi.", "success");
      setEdit(null);
      reload();
    } catch (e) {
      notify(e instanceof ApiError ? e.message : "Oran kaydedilemedi.");
    } finally {
      setBusy(false);
    }
  }
  async function remove(ownerId: string) {
    const ok = await confirmDialog({ title: "Özel oranı kaldır", text: "Kaptan genel orana döner.", confirmLabel: "Kaldır", danger: true });
    if (!ok) return;
    try {
      await api.removeOwnerCommission(ownerId);
      reload();
    } catch (e) {
      notify(e instanceof ApiError ? e.message : "Oran kaldırılamadı.");
    }
  }

  return (
    <>
      <PageHeader
        title="Komisyon"
        actions={
          manages ? (
            <Button variant="secondary" onClick={() => open(null, "Genel oran", data.globalRate)}>
              Genel oranı düzenle
            </Button>
          ) : null
        }
      />
      <Stats
        items={[
          { label: "Rezervasyonlardan kesilen oran", value: `%${data.appliedRate}` },
          { label: "Kayıtlı genel oran", value: `%${data.globalRate}` },
        ]}
      />
      <Alert variant={differs ? "warning" : "info"} className="mb-10">
        Yeni rezervasyonlarda şu an her zaman %{data.appliedRate} kesiliyor. Burada kaydettiğin oranlar henüz ödemelere uygulanmıyor.
      </Alert>
      <Section title="Kaptana özel oranlar">
        {data.overrides.length === 0 ? (
          <p className="cp-admin-text">Kayıtlı özel oran yok.</p>
        ) : (
          <ul className="cp-list">
            {data.overrides.map((o) => {
              const name = o.owner?.fullName ?? o.owner?.email ?? "Silinmiş kaptan";
              return (
                <li key={o.ownerId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  {o.owner ? (
                    <Link href={`/users/${o.ownerId}`} className="cp-link">
                      {name}
                    </Link>
                  ) : (
                    name
                  )}
                  <span className="flex items-center gap-3">
                    <b className="font-semibold">%{o.rate}</b>
                    {manages ? (
                      <>
                        <Button size="sm" variant="secondary" onClick={() => open(o.ownerId, name, o.rate)}>
                          Düzenle
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => void remove(o.ownerId)}>
                          Kaldır
                        </Button>
                      </>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
      <Modal
        open={edit !== null}
        onClose={() => setEdit(null)}
        title={edit?.title}
        footer={
          <Button loading={busy} disabled={!valid} onClick={() => void save()}>
            Kaydet
          </Button>
        }
      >
        <Field label="Oran (%)" error={value.trim() && !valid ? "0 ile 100 arasında bir sayı yaz" : undefined}>
          <Input inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} />
        </Field>
      </Modal>
    </>
  );
}
