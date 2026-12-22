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
    <div role="status" aria-live="polite" className={fullScreen ? "cp-loader cp-loader--full" : "cp-loader"}>
      <div className="cp-loader-inner">
        {fullScreen ? <AhoyLogo size={34} tag="Kaptan" /> : null}
        <div className="cp-loader-track" aria-hidden>
          <span className="cp-loader-bar" />
        </div>
        <p className="cp-loader-label">{label}</p>
      </div>
    </div>
  );
}
