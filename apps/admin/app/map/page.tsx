"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Alert, EmptyState, PageHeader, Section, SkeletonRows } from "@ahoy/ui/panel";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/use-list";
import { SearchInput } from "../../components/SearchInput";
import { Stats } from "../../components/Facts";

const fold = (s: string) => s.toLocaleLowerCase("tr-TR");

/** Yayındaki ilanlar şehirlere göre; bir şehre basınca liste ona süzülür. */
export default function LocationsPage() {
  const { data, error } = useLoad("map", () => api.getMapBoats());
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const boats = useMemo(() => {
    const q = fold(search);
    return (data?.boats ?? []).filter(
      (b) =>
        (!city || b.city === city) &&
        (!q || [b.title, b.locationLabel, b.owner.fullName].some((v) => v && fold(v).includes(q)))
    );
  }, [data, search, city]);

  if (error && !data) return <Alert>{error}</Alert>;
  if (!data) return <SkeletonRows count={5} />;
  const max = Math.max(1, ...data.byCity.map((c) => c.count));

  return (
    <>
      <PageHeader title="Konum dağılımı" />
      <Stats
        items={[
          { label: "Yayındaki ilan", value: data.total },
          { label: "Haritada yeri olan", value: data.withCoords },
          { label: "Şehir", value: data.byCity.length },
        ]}
      />
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[320px_minmax(0,1fr)]">
        <Section title="Şehirler">
          {data.byCity.length === 0 ? <p className="cp-admin-text">Yayındaki ilanlarda şehir bilgisi yok.</p> : null}
          <ul className="space-y-1">
            {data.byCity.map((c) => (
              <li key={c.city}>
                <button
                  type="button"
                  aria-pressed={city === c.city}
                  onClick={() => setCity(city === c.city ? "" : c.city)}
                  className={`block w-full rounded-[8px] px-3 py-2 text-left ${city === c.city ? "bg-gray-100" : "hover:bg-gray-50"}`}
                >
                  <span className="flex justify-between gap-3">
                    <span className="cp-truncate">{c.city}</span>
                    <span>{c.count}</span>
                  </span>
                  <span className="mt-1.5 block h-1 rounded-full bg-brand-500" style={{ width: `${(c.count / max) * 100}%` }} />
                </button>
              </li>
            ))}
          </ul>
        </Section>
        <div className="min-w-0">
          <div className="cp-admin-filters">
            <SearchInput value={search} onChange={setSearch} placeholder="İlan, konum ya da kaptan ara" />
          </div>
          {boats.length === 0 ? (
            <EmptyState title="İlan bulunamadı" />
          ) : (
            <div className="cp-admin-table">
              <table>
                <thead>
                  <tr>
                    <th className="px-4 py-3 text-left">İlan</th>
                    <th className="px-4 py-3 text-left">Konum</th>
                    <th className="px-4 py-3 text-left">Kaptan</th>
                    <th className="px-4 py-3 text-left">Haritada</th>
                  </tr>
                </thead>
                <tbody>
                  {boats.map((b) => (
                    <tr key={b.id}>
                      <td className="px-4 py-3">
                        <Link href={`/boats/${b.id}`} className="font-semibold">
                          {b.title ?? "İsimsiz ilan"}
                        </Link>
                      </td>
                      <td data-label="Konum" className="px-4 py-3">{b.locationLabel ?? "—"}</td>
                      <td data-label="Kaptan" className="px-4 py-3">{b.owner.fullName ?? "—"}</td>
                      <td data-label="Haritada" className="px-4 py-3">
                        {b.latitude && b.longitude ? (
                          <a
                            href={`https://www.google.com/maps?q=${b.latitude},${b.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="cp-link"
                          >
                            Aç
                          </a>
                        ) : (
                          "Yok"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
