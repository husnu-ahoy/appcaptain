import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "@fortawesome/fontawesome-svg-core/styles.css";
import { AuthProvider } from "../components/auth-provider";
import { QueryProvider } from "../lib/providers/QueryProvider";
import "./globals.css";
// Tasarım değişkenleri (tek kaynak) ve ortak bileşen stilleri; globals.css'ten sonra yüklenir.
import "@ahoy/ui/panel/tokens.css";
import "@ahoy/ui/panel/ds.css";
import "@ahoy/ui/panel/calendar.css";
import "./styles/boats.css";
import "./styles/bookings.css";
import "./styles/discounts.css";
import "./styles/experiences.css";
import "./styles/legal.css";
import "./styles/messages.css";
import "./styles/payments.css";
import "./styles/profile.css";

// Ahoy Boat — web sitesiyle aynı yazı tipi (logo için 800 ağırlığı dahil).
const manrope = Manrope({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Ahoy Kaptan Paneli",
  description: "Teknelerini, rezervasyonlarını ve kazançlarını yönet.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr" className={manrope.variable}>
      {/* Üçüncü taraf script yok: kaptan oturumu (erişim token'ı) bu sayfalarda yaşar; GTM 2026-12-19
          güvenlik denetiminde (A-18) kaldırıldı. Analitik gerekiyorsa yalnızca onay sonrası ve
          giriş gerektirmeyen sayfalarda yüklenmeli. */}
      <body>
        <QueryProvider>
          <AuthProvider>{children}</AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
