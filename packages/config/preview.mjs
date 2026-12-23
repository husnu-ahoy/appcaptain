/**
 * İlan önizlemesi: kaptan paneli, sitenin /onizleme sayfasını çerçeve içinde açar.
 * Site yalnız buradaki panellerin çerçevesinde görünür ve yalnız onlardan veri kabul eder;
 * diğer bütün sayfalarda çerçeve yasağı sürer.
 */
export const PREVIEW_PATH = "/onizleme";

const SITE = "https://www.ahoyboat.com";
const PANELS = ["https://partner.ahoyboat.com"];

const origins = (value) => (value ?? "").split(/[\s,]+/).filter((v) => /^https?:\/\/[^/;]+$/.test(v));

/** Sitenin önizlemesini açabilen paneller. PREVIEW_PANEL_ORIGINS yalnız yerel denemeler için. */
export const previewPanelOrigins = () => [...PANELS, ...origins(process.env.PREVIEW_PANEL_ORIGINS)];

/** Panelin çerçevede açacağı site adresi. */
export const previewSiteOrigin = () => origins(process.env.NEXT_PUBLIC_WEB_URL)[0] ?? SITE;
