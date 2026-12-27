import type { ReactNode } from "react";
import { PageTabs, type PageTab } from "../../components/PageTabs";

const TABS: PageTab[] = [
  { href: "/support", label: "Talepler", exact: true },
  { href: "/support/reports", label: "Sohbet şikayetleri" },
  { href: "/support/templates", label: "Yanıt şablonları" },
];

export default function SupportLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PageTabs label="Destek" tabs={TABS} />
      {children}
    </>
  );
}
