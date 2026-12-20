import { redirect } from "next/navigation";

/** Eski tekne takvimi: tek takvim sayfasına yönlendirir. */
export default async function BoatCalendarRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/calendar?boat=${encodeURIComponent(id)}`);
}
