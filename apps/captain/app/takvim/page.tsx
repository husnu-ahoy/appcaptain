"use client";

import { useAuth } from "../../components/auth-provider";
import { CaptainCalendar } from "../../components/calendar/CaptainCalendar";
import { ButtonLink, EmptyState, PageHeader, Skeleton } from "../../components/ds";
import { AppShell } from "../../components/layout/AppShell";
import { useMyBoats } from "../../lib/hooks";

function CalendarContent() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const { data: boats, loading, error } = useMyBoats(!authLoading && isAuthenticated);

  if (authLoading || loading || (!boats && !error)) {
    return <Skeleton className="cp-cal-skeleton" />;
  }
  if (error) {
    return <EmptyState title="Tekneler yüklenemedi" description="Sayfayı yenileyip tekrar dene." />;
  }
  if (!boats || boats.length === 0) {
    return (
      <EmptyState
        title="Henüz teknen yok"
        description="Takvimi kullanmak için önce bir tekne ekle."
        action={
          <ButtonLink href="/teknelerim/yeni" variant="primary" icon="plus">
            Tekne ekle
          </ButtonLink>
        }
      />
    );
  }
  return <CaptainCalendar boats={boats} />;
}

export default function CalendarPage() {
  return (
    <AppShell active="calendar">
      <PageHeader title="Takvim" lead="Rezervasyonlarını gör, müsait olmadığın günleri kapat, fiyatını güncelle." />
      <CalendarContent />
    </AppShell>
  );
}
