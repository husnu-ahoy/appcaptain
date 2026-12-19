import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "@fortawesome/fontawesome-svg-core/styles.css";
import { AuthProvider } from "../components/auth-provider";
import { QueryProvider } from "../lib/providers/QueryProvider";
import "./globals.css";

// Ahoy Boats — web sitesiyle aynı yazı tipi (logo için 800 ağırlığı dahil).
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
