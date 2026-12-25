import { existsSync, readFileSync } from "node:fs";
import createNextIntlPlugin from "next-intl/plugin";
import { contentSecurityPolicy } from "../../packages/config/csp.mjs";
import { PREVIEW_PATH, previewPanelOrigins } from "../../packages/config/preview.mjs";

/** scripts/build-images.mjs'in yazdığı sürüm; dosya yoksa (boylar üretilmediyse) ya da beklenen biçimde değilse boş. */
function imageVersion() {
  try {
    const version = readFileSync(new URL("./public/boylar/surum.txt", import.meta.url), "utf8").trim();
    return /^[0-9a-f]{10}$/.test(version) ? version : "";
  } catch {
    return "";
  }
}

/**
 * Baseline security headers (docs/deployment-security.md, SEC-18). The Content-Security-Policy
 * and the reasons behind it are in packages/config/csp.mjs.
 */
const securityHeaders = (ancestors = []) => [
  // Çerçeve izni olan sayfada (ilan önizlemesi) sınır frame-ancestors'tadır; bu başlık liste bilmez.
  ...(ancestors.length > 0 ? [] : [{ key: "X-Frame-Options", value: "DENY" }]),
  {
    key: "Content-Security-Policy",
    value: contentSecurityPolicy({
      apiUrl: process.env.NEXT_PUBLIC_API_URL,
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
      dev: process.env.NODE_ENV === "development",
      ancestors,
    }),
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), payment=(), usb=(), geolocation=(self)" },
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];

/**
 * Only this project's Supabase Storage may be optimised by next/image (audit
 * A-21): a wildcard `*.supabase.co` would let any Supabase tenant's files be
 * proxied through our image endpoint. The host comes from the same env var
 * the browser Supabase client uses; the fallback is the production project.
 */
const FALLBACK_SUPABASE_HOST = "jihihjaamotedaizksdy.supabase.co";
function supabaseHost() {
  try {
    const host = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
    return host || FALLBACK_SUPABASE_HOST;
  } catch {
    return FALLBACK_SUPABASE_HOST;
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // /studio: ekibin içerik ekranı (Sanity Studio). Studio Sanity'de barınır; giriş ve yetki orada denetlenir.
  // Eski adresler (2026-12-22): "Charter firmaları" sayfası "Tekne Sahipleri" oldu.
  async redirects() {
    return [
      { source: "/studio/:path*", destination: "https://ahoyboat.sanity.studio", permanent: false },
      { source: "/charter-firmalari", destination: "/tekne-sahipleri/profiller", permanent: true },
      { source: "/charter-firmalari/:slug", destination: "/tekne-sahipleri/:slug", permanent: true },
    ];
  },
  // Uzantılı bozuk adres (ör. /yok.txt) dil katmanına (middleware) uğramaz ve app/[locale]'e "dil" gibi düşerdi:
  // Türkçe 404. Gerçek dosyalar ve robots.txt, sitemap.xml gibi adresler bundan önce eşleşir.
  async rewrites() {
    return { beforeFiles: [], afterFiles: [{ source: "/:file([^/]+\\.[a-zA-Z0-9]+)", destination: "/tr/bulunamadi" }], fallback: [] };
  },
  async headers() {
    return [
      { source: `/((?!${PREVIEW_PATH.slice(1)}$).*)`, headers: securityHeaders() },
      { source: "/boylar/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
      { source: PREVIEW_PATH, headers: securityHeaders(previewPanelOrigins()) },
    ];
  },
  env: {
    NEXT_PUBLIC_PREVIEW_PANELS: previewPanelOrigins().join(" "),
    // scripts/build-images.mjs çalıştıysa hazır boylar kullanılır; yoksa özgün dosyalar.
    NEXT_PUBLIC_IMAGE_SIZES: existsSync(new URL("./public/boylar/2560", import.meta.url)) ? "1" : "",
    // Fotoğrafların içerik sürümü: hazır boy adreslerinin sonuna eklenir, fotoğraf değişince adres de değişir.
    NEXT_PUBLIC_IMAGE_VERSION: imageVersion(),
  },
  transpilePackages: ["@ahoy/ui", "@ahoy/shared"],
  images: {
    // Vercel'in görsel küçültme servisi (/_next/image, kotalı) kullanılmaz: bkz. lib/imageLoader.ts.
    loader: "custom",
    loaderFile: "./lib/imageLoader.ts",
    deviceSizes: [640, 828, 1080, 1920, 2560],
    imageSizes: [256, 384],
    remotePatterns: [
      { protocol: "https", hostname: supabaseHost(), pathname: "/storage/v1/object/public/**" },
      // Sample content (app/kaptanlar/data.ts, lib/data.ts) still uses Unsplash.
      { protocol: "https", hostname: "images.unsplash.com" },
      // Örnek ilanlar (structuredRules.sample_listing) sitenin kendi görsellerini tam adresle kullanır.
      { protocol: "https", hostname: "www.ahoyboat.com", pathname: "/home/**" },
      { protocol: "https", hostname: "www.ahoyboat.com", pathname: "/pages/**" },
    ],
  },
};

export default createNextIntlPlugin("./i18n/request.ts")(nextConfig);
