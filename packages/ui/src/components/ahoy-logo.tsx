import { cn } from "../lib/cn";

export interface AhoyLogoProps {
  /** Eski yazı logosundaki "ahoy" boyutu (px); logo dosyası bununla aynı yükseklikte gösterilir. */
  size?: number;
  /** Koyu zemin için "light". */
  tone?: "brand" | "light";
  /** Logonun yanındaki küçük etiket (ör. "Kaptan", "Admin"). */
  tag?: string;
  /** Dar alanlar için yalnızca "ahoy!" pill'i (marka kitinin kompakt logosu). */
  compact?: boolean;
  className?: string;
}

/**
 * Ahoy Boats logosu — marka kitindeki logo dosyası (her uygulamanın public/brand klasöründe).
 */
export function AhoyLogo({ size = 30, tone = "brand", tag, compact = false, className }: AhoyLogoProps) {
  // Eski yazı logosunun kutu yüksekliği: (0.8 + 0.1×0.47 + 0.47) × size = 1.317 × size (yuvarlanmadan).
  const height = size * 1.317;
  const light = tone === "light";
  const file = compact
    ? { src: "/brand/ahoy-mark.png", width: 259, height: 120 }
    : light
      ? { src: "/brand/ahoy-boat-horizontal-light.png", width: 332, height: 80 }
      : { src: "/brand/ahoy-boat-horizontal.png", width: 398, height: 96 };
  return (
    <span className={cn("inline-flex items-center gap-2.5 align-top", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- statik logo dosyası */}
      <img
        src={file.src}
        width={Math.round((file.width * height) / file.height)}
        height={Math.round(height)}
        alt="Ahoy Boats"
        className="block max-w-none shrink-0"
        style={{ height, width: "auto" }}
      />
      {tag ? (
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider",
            tone === "light" ? "bg-white/15 text-white" : "bg-brand-50 text-brand-600"
          )}
        >
          {tag}
        </span>
      ) : null}
    </span>
  );
}
