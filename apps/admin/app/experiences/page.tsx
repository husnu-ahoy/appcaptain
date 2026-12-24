"use client";

import Link from "next/link";
import { EXPERIENCE_CATEGORY_LABELS } from "@ahoy/shared";
import { Alert, Button, EmptyState, PageHeader, SkeletonRows, StatusTag } from "@ahoy/ui/panel";
import { api } from "../../lib/api";
import { dateTr, EXPERIENCE_STATUS, experienceStatus } from "../../lib/labels";
import { useLoad, useUrlFilters } from "../../lib/use-list";
import { ExperienceActions } from "../../components/ExperienceActions";
import { MissingTranslations } from "../../components/MissingTranslations";
import { useAdminCan } from "../../lib/admin-role";
import { Pager } from "../../components/Pager";
import { SearchInput } from "../../components/SearchInput";

const LIMIT = 20;
const CATEGORIES: Record<string, string> = EXPERIENCE_CATEGORY_LABELS;

export default function AdminExperiencesPage() {
  const can = useAdminCan();
  const { values: f, page, set, setPage, clear, active } = useUrlFilters(["search", "status", "category"]);
  const { data, error, loading, reload } = useLoad(JSON.stringify([f, page]), () => api.listExperiences({ ...f, page, limit: LIMIT }));

  return (
    <>
      <PageHeader title="Deneyimler" />
      {can("experiences.moderate") ? <MissingTranslations type="experiences" noun="deneyimin" /> : null}
      <div className="cp-admin-filters">
        <SearchInput value={f.search} onChange={(search) => set({ search })} placeholder="Deneyim, kaptan ya da e-posta ara" />
        <select aria-label="Durum" value={f.status} onChange={(e) => set({ status: e.target.value })} className="cp-input w-auto">
          <option value="">Tüm durumlar</option>
          {Object.entries(EXPERIENCE_STATUS).map(([v, s]) => (
            <option key={v} value={v}>
              {s.label}
            </option>
          ))}
        </select>
        <select aria-label="Kategori" value={f.category} onChange={(e) => set({ category: e.target.value })} className="cp-input w-auto">
          <option value="">Tüm kategoriler</option>
          {Object.entries(CATEGORIES).map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
        {active ? (
          <Button variant="link" onClick={clear}>
            Temizle
          </Button>
        ) : null}
      </div>

      {error ? <Alert>{error}</Alert> : null}
      {!data && loading ? (
        <SkeletonRows count={6} />
      ) : data && data.items.length === 0 ? (
        <EmptyState title={active ? "Bu filtrede deneyim yok" : "Henüz deneyim yok"} />
      ) : data ? (
        <>
          <div className="cp-admin-table" aria-busy={loading}>
            <table>
              <thead>
                <tr>
                  <th className="px-4 py-3 text-left">Deneyim</th>
                  <th className="px-4 py-3 text-left">Kaptan</th>
                  <th className="px-4 py-3 text-left">Durum</th>
                  <th className="px-4 py-3 text-left">Güncelleme</th>
                  <th className="px-4 py-3 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((exp) => {
                  const st = experienceStatus(exp.status);
                  return (
                    <tr key={exp.id}>
                      <td className="px-4 py-3">
                        <Link href={`/experiences/${exp.id}`} className="block min-w-[12rem]">
                          <span className="block font-semibold">{exp.title || "İsimsiz taslak"}</span>
                          <span className="cp-admin-stat-label">{exp.category ? (CATEGORIES[exp.category] ?? exp.category) : "Kategori seçilmemiş"}</span>
                        </Link>
                      </td>
                      <td data-label="Kaptan" className="px-4 py-3">
                        {exp.captain.fullName ?? "—"}
                        <span className="cp-admin-stat-label block [overflow-wrap:anywhere]">{exp.captain.email ?? ""}</span>
                      </td>
                      <td data-label="Durum" className="px-4 py-3">
                        <StatusTag tone={st.tone}>{st.label}</StatusTag>
                      </td>
                      <td data-label="Güncelleme" className="whitespace-nowrap px-4 py-3">{dateTr(exp.updatedAt)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <ExperienceActions experience={exp} onChanged={reload} size="sm" />
                          <Link href={`/experiences/${exp.id}`} className="cp-btn cp-btn--secondary cp-btn--sm">
                            Detay
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pager page={page} limit={LIMIT} total={data.total} onPage={setPage} />
        </>
      ) : null}
    </>
  );
}
