import { AhoyLogo } from "@ahoy/ui";

/**
 * Panelin yükleme ekranı: Ahoy Kaptan logosu, altında ince akan bir çizgi ve kısa bir
 * yazı. Çizgi ve yazı ~250 ms sonra belirir; hızlı açılışlarda ekran göz kırpmaz.
 * `fullScreen` olmadan sayfa içindeki bir alanı (en az yarım ekran) kaplar.
 */
export function LoadingScreen({
  label = "Kaptan paneli açılıyor…",
  fullScreen = true,
}: {
  label?: string;
  fullScreen?: boolean;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center px-6 ${fullScreen ? "min-h-screen bg-cream" : "min-h-[50vh]"}`}
    >
      <div className="ahoy-loader flex flex-col items-center">
        {fullScreen ? <AhoyLogo size={34} tag="Kaptan" /> : null}
        <div className="ahoy-loader-track mt-6" aria-hidden>
          <span className="ahoy-loader-bar" />
        </div>
        <p className="ahoy-loader-label mt-4 text-body-sm font-medium text-gray-500">{label}</p>
      </div>
    </div>
  );
}
