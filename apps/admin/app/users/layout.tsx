import type { ReactNode } from "react";
import { PageTabs, type PageTab } from "../../components/PageTabs";

const TABS: PageTab[] = [
  { href: "/users", label: "Kaptanlar", exact: true },
  { href: "/users/guests", label: "Misafirler" },
];

export default function UsersLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PageTabs label="Kullanıcılar" tabs={TABS} />
      {children}
    </>
  );
}
