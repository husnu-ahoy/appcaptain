import type { ReactNode } from "react";
import { PageTabs, type PageTab } from "../../components/PageTabs";

const TABS: PageTab[] = [
  { href: "/reviews", label: "Tüm yorumlar", exact: true },
  { href: "/reviews/reported", label: "Şikayet edilenler" },
];

export default function ReviewsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PageTabs label="Yorumlar" tabs={TABS} />
      {children}
    </>
  );
}
