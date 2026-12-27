import type { Metadata } from "next";
import { Callout, type IconName } from "../../components/ds";
import { LegalTitle } from "./components";

export const metadata: Metadata = { title: "Yasal — AhoyBoat Partner" };

const CARDS: Array<{
  href: string;
  icon: IconName;
  title: string;
  desc: string;
}> = [
  {
    href: "/yasal/kullanim-kosullari",
    icon: "scale",
    title: "Kullanım Koşulları",
    desc: "Platform hizmetleri, kaptan yükümlülükleri, komisyon, iptal ve mesajlaşma kuralları.",
  },
  {
    href: "/yasal/gizlilik",
    icon: "lock",
    title: "Gizlilik Politikası",
    desc: "Toplanan veriler, paylaşım, saklama süreleri, hesap silme ve haklarınız.",
  },
  {
    href: "/yasal/kvkk",
    icon: "info",
    title: "KVKK Aydınlatma Metni",
    desc: "6698 sayılı kanun kapsamında kişisel verilerin işlenmesi.",
  },
  {
    href: "/yasal/cerezler",
    icon: "settings",
    title: "Çerez Politikası",
    desc: "Kullandığımız çerezler ve çerez yönetimi.",
  },
];

export default function LegalHubPage() {
  return (
    <div>
      <LegalTitle title="Yasal Bilgiler" />
      <div className="grid gap-4 sm:grid-cols-2">
        {CARDS.map((card) => (
          <Callout key={card.href} href={card.href} icon={card.icon} title={card.title} text={card.desc} />
        ))}
      </div>
    </div>
  );
}
