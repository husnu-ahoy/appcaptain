"use client";

import Link from "next/link";
import { EmptyState, Skeleton, faAnchor } from "@ahoy/ui";
import { useAuth } from "../../components/auth-provider";
import { CaptainCalendar } from "../../components/calendar/CaptainCalendar";
import { AppShell } from "../../components/layout/AppShell";
import { useMyBoats } from "../../lib/hooks";

function CalendarContent() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const { data: boats, loading, error } = useMyBoats(!authLoading && isAuthenticated);

  if (authLoading || loading || (!boats && !error)) {
    return <Skeleton className="h-[600px] w-full rounded-[24px]" />;
  }
  if (error) {
    return <EmptyState icon={faAnchor} title="Tekneler yüklenemedi" description="Sayfayı yenileyip tekrar dene." />;
  }
  if (!boats || boats.length === 0) {
    return (
      <EmptyState
        icon={faAnchor}
        title="Henüz teknen yok"
        description="Takvimi kullanmak için önce bir tekne ekle."
        action={
          <Link href="/boats/new" className="inline-flex h-11 items-center rounded-full bg-brand-500 px-5 text-[15px] font-semibold text-white hover:bg-brand-600">
            Tekne ekle
          </Link>
        }
      />
    );
  }
  return <CaptainCalendar boats={boats} />;
}

export default function CalendarPage() {
  return (
    <AppShell active="calendar">
      <div className="mb-6">
        <h1 className="text-[28px] font-extrabold tracking-tight text-ink sm:text-[34px]">Takvim</h1>
        <p className="mt-1 text-[15px] text-gray-600">Rezervasyonlarını gör, müsait olmadığın günleri kapat, fiyatını güncelle.</p>
      </div>
      <CalendarContent />
    </AppShell>
  );
}
