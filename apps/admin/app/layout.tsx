import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "@fortawesome/fontawesome-svg-core/styles.css";
import { AdminAppLayout } from "../components/AdminAppLayout";
import "./globals.css";
// Kaptan paneliyle ortak tasarım değişkenleri ve bileşen stilleri; globals.css'ten sonra yüklenir.
import "@ahoy/ui/panel/tokens.css";
import "@ahoy/ui/panel/ds.css";
import "@ahoy/ui/panel/calendar.css";
import "./admin.css";

// Ahoy Boat — web sitesiyle aynı yazı tipi (logo için 800 ağırlığı dahil).
const manrope = Manrope({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Ahoy Admin",
  description: "Ahoy Boat moderasyon ve yönetim paneli",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr" className={manrope.variable}>
      <body className="cp-admin">
        <AdminAppLayout>{children}</AdminAppLayout>
      </body>
    </html>
  );
}
