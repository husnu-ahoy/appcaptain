"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Alert, Button, Icon, SkeletonRows, StatusTag } from "@ahoy/ui/panel";
import { api, ApiError, type CaptainAccount } from "../../../lib/api";
import { useAdminCan, useCaptainManager } from "../../../lib/admin-role";
import { boatStatus, moneyTr, paymentStatus } from "../../../lib/labels";
import { AddBoatDialog } from "../../../components/AddBoatDialog";
import { confirmDialog, notify } from "../../../components/dialogs";
import { CaptainAccountCard } from "./CaptainAccountCard";

type OwnerDetail = Awaited<ReturnType<typeof api.getOwner>>["profile"];

const BADGE_PRESETS = [
  "Süper Tekne Sahibi",
  "Elit Sahip",
  "Doğrulanmış Sahip",
  "Öne Çıkan Kaptan",
];

function Stars({ value }: { value: number | null }) {
  if (value === null) return <span className="text-gray-400 text-xs">—</span>;
  return (
    <span className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <span key={i} className={`text-sm ${i < Math.round(value) ? "text-yellow-400" : "text-gray-200"}`}>★</span>
      ))}
      <span className="ml-1 text-xs text-gray-500">{value.toFixed(1)}</span>
    </span>
  );
}

export default function OwnerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [profile, setProfile] = useState<OwnerDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  // Badge state
  const [badgeInput, setBadgeInput] = useState("");
  const [badgeResult, setBadgeResult] = useState<string | null>(null);

  // Warning state
  const [warnOpen, setWarnOpen] = useState(false);
  const [warnMsg, setWarnMsg] = useState("");
  const [warnResult, setWarnResult] = useState<{ emailSent: boolean } | null>(null);

  // Captain account opened by the team: activation state, invitation, boat wizard.
  const [account, setAccount] = useState<CaptainAccount | null>(null);
  const { canManage } = useCaptainManager();
  const manages = useAdminCan()("users.manage");
  // Every role sees "Tekne ekle"; the dialog explains when the role may not use it.
  const [addingBoat, setAddingBoat] = useState(false);
  const closeAdd = useCallback(() => setAddingBoat(false), []);
  const [justCreated, setJustCreated] = useState(false);

  async function loadAccount() {
    try {
      setAccount(await api.getCaptainAccount(id));
    } catch {
      setAccount(null); // not a captain account, or no permission: the card stays hidden
    }
  }

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getOwner(id);
      setProfile(res.profile);
      setBadgeInput(res.profile.badge ?? "");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Yüklenemedi");
    } finally {
      setLoading(false);
    }
  }

  // After an action on the account card: refresh in place, so the card (and
  // the message it is showing) stays on screen.
  async function refreshProfile() {
    try {
      const res = await api.getOwner(id);
      setProfile(res.profile);
    } catch {
      // keep what is on screen
    }
  }

  useEffect(() => {
    load();
    setJustCreated(new URLSearchParams(window.location.search).get("yeni") === "1");
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (canManage) void loadAccount();
  }, [canManage]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSuspend() {
    if (!profile) return;
    const willSuspend = profile.isVerified;
    const name = profile.fullName ?? profile.email ?? "Bu kaptan";
    const ok = await confirmDialog(
      willSuspend
        ? { title: "Kaptanı askıya al", text: `${name} paneline giremez.`, confirmLabel: "Askıya al", danger: true }
        : { title: "Askıyı kaldır", text: `${name} yeniden paneline girebilir.`, confirmLabel: "Askıyı kaldır" }
    );
    if (!ok) return;
    setActionBusy(true);
    try {
      await api.suspendUser(id, willSuspend);
      await load();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "İşlem başarısız");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleSetBadge(badge: string | null) {
    setActionBusy(true);
    setBadgeResult(null);
    try {
      await api.setOwnerBadge(id, badge);
      setBadgeResult(badge ? `Rozet "${badge}" atandı.` : "Rozet kaldırıldı.");
      await load();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "İşlem başarısız");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleWarn() {
    if (!warnMsg.trim()) return;
    setActionBusy(true);
    setWarnResult(null);
    try {
      const res = await api.warnOwner(id, warnMsg.trim());
      setWarnResult(res);
      setWarnMsg("");
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "İşlem başarısız");
    } finally {
      setActionBusy(false);
    }
  }

  if (loading) return <SkeletonRows count={5} />;
  if (error) return <div className="cp-notice cp-notice--danger">{error}</div>;
  if (!profile) return null;

  const { stats } = profile;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link href="/users" className="cp-link mb-3">
          <Icon name="arrow-left" className="cp-icon--sm" />
          Kaptanlar
        </Link>
        <div className="flex flex-wrap items-start gap-3">
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <h1 className="cp-title">{profile.fullName ?? "—"}</h1>
              {profile.badge && (
                <StatusTag tone="info">{profile.badge}</StatusTag>
              )}
              <span className={`cp-tag ${profile.isVerified ? "cp-tag--success" : "cp-tag--danger"}`}>
                {profile.isVerified ? "Aktif" : "Askıda"}
              </span>
              {account && !account.activated ? (
                <StatusTag tone="warning">Şifre bekleniyor</StatusTag>
              ) : null}
            </div>
            <div className="mt-1 flex flex-wrap gap-4 text-sm text-gray-500">
              {profile.email && <span>{profile.email}</span>}
              {profile.phone && <span>{profile.phone}</span>}
              {profile.companyName && <span className="font-medium">{profile.companyName}</span>}
              {profile.address && <span>{profile.address}</span>}
              <span>Kayıt: {new Date(profile.createdAt).toLocaleDateString("tr-TR")}</span>
            </div>
          </div>
          <Button icon="plus" onClick={() => setAddingBoat(true)}>
            Tekne ekle
          </Button>
        </div>
      </div>

      <AddBoatDialog open={addingBoat} onClose={closeAdd} captain={{ id, name: profile.fullName ?? profile.email ?? "bu kaptanın", address: profile.address }} />
      {justCreated ? (
        <Alert variant="success">
          <strong>Kaptan hesabı oluşturuldu.</strong> Şimdi kaptan adına teknesini ekleyebilir, hazır olduğunda kaptana
          giriş e-postasını gönderebilirsin.
        </Alert>
      ) : null}

      {canManage && account ? (
        <CaptainAccountCard
          captainId={id}
          profile={profile}
          account={account}
          boatCount={profile.boats.length}
          onChanged={async () => {
            await Promise.all([refreshProfile(), loadAccount()]);
          }}
        />
      ) : null}

      {/* Stats */}
      <div className="cp-admin-stats">
        {[
          { label: "İlan", value: stats.boatCount },
          { label: "Tahsil edilen", value: moneyTr(stats.totalRevenue) },
          { label: "Komisyonumuz", value: moneyTr(stats.totalCommission) },
          { label: "Kaptanın payı", value: moneyTr(stats.totalNetAmount) },
        ].map((s) => (
          <div key={s.label} className="cp-admin-stat">
            <div className="cp-admin-stat-label">{s.label}</div>
            <div className="cp-admin-stat-value">{s.value}</div>
          </div>
        ))}
      </div>

      {/* Actions: suspend + badge + warn */}
      {manages ? <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {/* Suspend */}
        <div className="rounded-card border border-gray-200/70 bg-white p-5">
          <h2 className="cp-admin-h mb-3">Hesap durumu</h2>
          <Button block variant={profile.isVerified ? "danger" : "secondary"} disabled={actionBusy} onClick={() => void handleSuspend()}>
            {profile.isVerified ? "Askıya al" : "Askıyı kaldır"}
          </Button>
        </div>

        {/* Badge */}
        <div className="rounded-card border border-gray-200/70 bg-white p-5">
          <h2 className="cp-admin-h mb-3">Rozet ata</h2>
          <div className="flex gap-2">
            <input
              list="badge-presets"
              value={badgeInput}
              onChange={(e) => setBadgeInput(e.target.value)}
              placeholder="Rozet adı..."
              className="cp-input flex-1"
            />
            <datalist id="badge-presets">
              {BADGE_PRESETS.map((b) => <option key={b} value={b} />)}
            </datalist>
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => handleSetBadge(badgeInput.trim() || null)}
              className="cp-btn cp-btn--secondary"
            >
              Ata
            </button>
          </div>
          {profile.badge && (
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => handleSetBadge(null)}
              className="mt-2 text-xs text-red-500 hover:underline"
            >
              Rozeti Kaldır
            </button>
          )}
          {badgeResult && <p className="mt-2 text-xs text-green-600">{badgeResult}</p>}
        </div>

        {/* Warn */}
        <div className="rounded-card border border-gray-200/70 bg-white p-5">
          <h2 className="cp-admin-h mb-3">Uyarı gönder</h2>
          {!warnOpen ? (
            <button
              type="button"
              onClick={() => setWarnOpen(true)}
              className="cp-btn cp-btn--secondary w-full"
            >
              Uyarı yaz
            </button>
          ) : (
            <div className="space-y-2">
              <textarea
                value={warnMsg}
                onChange={(e) => setWarnMsg(e.target.value)}
                rows={3}
                placeholder="Uyarı mesajı..."
                className="cp-input"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={actionBusy || !warnMsg.trim()}
                  onClick={handleWarn}
                  className="cp-btn cp-btn--primary cp-btn--sm flex-1"
                >
                  Gönder
                </button>
                <button
                  type="button"
                  onClick={() => { setWarnOpen(false); setWarnMsg(""); setWarnResult(null); }}
                  className="cp-btn cp-btn--secondary cp-btn--sm"
                >
                  Vazgeç
                </button>
              </div>
              {warnResult !== null && (
                <p className={`text-xs ${warnResult.emailSent ? "text-green-600" : "text-orange-500"}`}>
                  {warnResult.emailSent ? "Uyarı e-postası gönderildi." : "Kaydedildi, ancak e-posta gönderilemedi."}
                </p>
              )}
            </div>
          )}
        </div>
      </div> : null}

      {/* Boats */}
      <div className="overflow-x-auto rounded-card border border-gray-200/70 bg-white">
        <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-4">
          <h2 className="cp-admin-h">
            İlanlar
            <span className="ml-2 text-xs font-normal text-gray-400 normal-case">({stats.boatCount} toplam)</span>
          </h2>
          <Button size="sm" variant="secondary" icon="plus" onClick={() => setAddingBoat(true)}>
            Tekne ekle
          </Button>
        </div>
        {profile.boats.length === 0 ? (
          <div className="py-8 text-center text-sm text-gray-400">
            Henüz ilan yok.
            {canManage ? " Kaptan adına ilk teknesini eklemek için \"Tekne ekle\"ye bas." : null}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left">
              <tr>
                <th className="px-4 py-3 text-left">İlan</th>
                <th className="px-4 py-3 text-left">Durum</th>
                <th className="px-4 py-3 text-left">Rezervasyon</th>
                <th className="px-4 py-3 text-left">Puan</th>
                <th className="px-4 py-3 text-left">Eklenme</th>
                {canManage ? <th className="px-4 py-3 text-right">Sihirbaz</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {profile.boats.map((boat) => (
                <tr key={boat.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <Link href={`/boats/${boat.id}`} className="font-medium text-brand-700 hover:underline">
                      {boat.title ?? "(İsimsiz)"}
                    </Link>
                  </td>
                  <td data-label="Durum" className="px-4 py-3">
                    <span className={`cp-tag ${`cp-tag--${boatStatus(boat.status).tone}`}`}>
                      {boatStatus(boat.status).label}
                    </span>
                  </td>
                  <td data-label="Rezervasyon" className="px-4 py-3 text-gray-500">{boat.bookingCount}</td>
                  <td data-label="Puan" className="px-4 py-3"><Stars value={boat.avgRating} /></td>
                  <td data-label="Eklenme" className="px-4 py-3 text-gray-400">{new Date(boat.createdAt).toLocaleDateString("tr-TR")}</td>
                  {canManage ? (
                    <td data-label="Sihirbaz" className="px-4 py-3 text-right">
                      <Link
                        href={`/boat-wizard/${boat.id}`}
                        className="cp-btn cp-btn--secondary cp-btn--sm"
                      >
                        {boat.status === "DRAFT" ? "Devam et" : "Düzenle"}
                      </Link>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Recent Payments */}
      <div className="overflow-x-auto rounded-card border border-gray-200/70 bg-white">
        <div className="border-b border-gray-100 px-5 py-4">
          <h2 className="cp-admin-h">
            Son ödemeler
            <span className="ml-2 text-xs font-normal text-gray-400 normal-case">({stats.bookingCount} tahsil edilen)</span>
          </h2>
        </div>
        {profile.recentPayments.length === 0 ? (
          <div className="py-8 text-center text-sm text-gray-400">Henüz ödeme yok.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left">
              <tr>
                <th className="px-4 py-3 text-left">Tekne</th>
                <th className="px-4 py-3 text-left">Tutar</th>
                <th className="px-4 py-3 text-left">Komisyon</th>
                <th className="px-4 py-3 text-left">Net</th>
                <th className="px-4 py-3 text-left">Durum</th>
                <th className="px-4 py-3 text-left">Tarih</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {profile.recentPayments.map((p) => (
                <tr key={p.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-gray-700">{p.boatName}</td>
                  <td data-label="Tutar" className="px-4 py-3 font-medium text-gray-900">{moneyTr(p.amount, p.currency)}</td>
                  <td data-label="Komisyon" className="px-4 py-3 text-red-500">−{moneyTr(p.commission, p.currency)}</td>
                  <td data-label="Net" className="px-4 py-3 font-medium text-green-700">{moneyTr(p.netAmount, p.currency)}</td>
                  <td data-label="Durum" className="px-4 py-3">
                    <span className={`cp-tag ${`cp-tag--${paymentStatus(p.status).tone}`}`}>
                      {paymentStatus(p.status).label}
                    </span>
                  </td>
                  <td data-label="Tarih" className="px-4 py-3 text-gray-400">{new Date(p.createdAt).toLocaleDateString("tr-TR")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
