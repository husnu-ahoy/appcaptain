import Link from "next/link";

const TABS = [
  { key: "account", label: "Hesap bilgileri", href: "/profil/bilgiler" },
  { key: "story", label: "Misafir profilim", href: "/profil/tanitim" },
] as const;

export function ProfileTabs({ active }: { active: (typeof TABS)[number]["key"] }) {
  return (
    <nav aria-label="Profil sayfaları" className="cp-tabs cp-prof-tabs">
      {TABS.map((tab) => (
        <Link key={tab.key} href={tab.href} className="cp-tab" aria-current={tab.key === active ? "page" : undefined}>
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
