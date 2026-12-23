import type { ReactNode } from "react";
import { PageTabs, type PageTab } from "../../components/PageTabs";

const TABS: PageTab[] = [
  { href: "/notifications", label: "Gönder", exact: true },
  { href: "/notifications/templates", label: "Şablonlar" },
  { href: "/notifications/history", label: "Geçmiş" },
];

export default function NotificationsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PageTabs label="E-posta" tabs={TABS} />
      {children}
    </>
  );
}
