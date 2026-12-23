import type { ReactNode } from "react";
import { PageTabs, type PageTab } from "../../components/PageTabs";

const TABS: PageTab[] = [
  { href: "/finance", label: "Ödemeler", exact: true },
  { href: "/finance/commission", label: "Komisyon oranları" },
  { href: "/finance/reports", label: "Raporlar" },
];

export default function FinanceLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PageTabs label="Finans" tabs={TABS} />
      {children}
    </>
  );
}
