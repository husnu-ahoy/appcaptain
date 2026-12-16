"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert, Input, Modal } from "@ahoy/ui";
import { api, ApiError } from "../lib/api";
import { captainManagerNotice, type CaptainManagerAccess } from "../lib/admin-role";

type Captain = Awaited<ReturnType<typeof api.listUsers>>["items"][number];

interface Props {
  open: boolean;
  onClose: () => void;
  access: CaptainManagerAccess;
}

/**
 * "+ Tekne ekle" on the listings page: pick the captain whose account the boat
 * belongs to (or open a new captain account), then continue in the same
 * listing wizard the captain panel uses.
 */
export function AddBoatForCaptainDialog({ open, onClose, access }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [captains, setCaptains] = useState<Captain[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setError(null);
    setBusyId(null);
  }, [open]);

  // Newest captains first; typing searches name, e-mail, company and phone.
  useEffect(() => {
    if (!open || access.canManage !== true) return;
    let alive = true;
    setLoading(true);
    const timer = setTimeout(
      async () => {
        try {
          const res = await api.listUsers({ search: query.trim() || undefined, limit: 8 });
          if (!alive) return;
          setCaptains(res.items.filter((u) => u.role === "OWNER"));
          setError(null);
        } catch (err) {
          if (alive) setError(err instanceof ApiError ? err.message : "Kaptanlar yüklenemedi.");
        } finally {
          if (alive) setLoading(false);
        }
      },
      query ? 250 : 0
    );
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [open, query, access.canManage]);

  async function addBoatFor(captain: Captain) {
    setBusyId(captain.id);
    setError(null);
    try {
      const boat = await api.createBoatForCaptain(captain.id);
      router.push(`/boat-wizard/${boat.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "İlan oluşturulamadı.");
      setBusyId(null);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Kaptan adına tekne ekle">
      {access.canManage === false ? (
        <Alert variant="warning">{captainManagerNotice(access.role)}</Alert>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-gray-500">
            Tekne hangi kaptanın hesabına eklenecek? Kaptanı seç; kaptan panelindeki ilan sihirbazının aynısı açılır.
          </p>
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ad, e-posta, firma veya telefon ara…"
            aria-label="Kaptan ara"
            autoComplete="off"
            autoFocus
          />
          {error ? <Alert>{error}</Alert> : null}
          <ul className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200" aria-live="polite">
            {captains.length === 0 ? (
              <li className="px-4 py-6 text-center text-sm text-gray-400">
                {loading || access.canManage === null
                  ? "Yükleniyor…"
                  : query.trim()
                    ? "Bu aramayla kaptan bulunamadı."
                    : "Henüz kaptan hesabı yok."}
              </li>
            ) : (
              captains.map((captain) => (
                <li key={captain.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-gray-900">{captain.fullName ?? "—"}</div>
                    <div className="truncate text-xs text-gray-400">
                      {[captain.email, captain.companyName].filter(Boolean).join(" · ") || "—"}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11.5px]">
                      <span className="text-gray-500">{captain._count.boats} ilan</span>
                      {!captain.activated ? (
                        <span className="rounded-full bg-amber-100 px-2 py-px font-medium text-amber-800">
                          Şifre bekleniyor
                        </span>
                      ) : null}
                      {!captain.isVerified ? (
                        <span className="rounded-full bg-red-100 px-2 py-px font-medium text-red-700">Askıda</span>
                      ) : null}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => addBoatFor(captain)}
                    disabled={busyId !== null}
                    className="shrink-0 whitespace-nowrap rounded-full bg-brand-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
                  >
                    {busyId === captain.id ? "Açılıyor…" : "Tekne ekle"}
                  </button>
                </li>
              ))
            )}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-cream-100/60 px-4 py-3 text-sm">
            <span className="text-gray-600">Kaptanın hesabı yok mu?</span>
            <Link href="/users/new" className="font-semibold text-brand-700 hover:underline">
              Yeni kaptan hesabı aç →
            </Link>
          </div>
        </div>
      )}
    </Modal>
  );
}
