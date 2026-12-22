/**
 * Baseline security headers (docs/deployment-security.md, SEC-18). The CSP only
 * uses directives that cannot break scripts (framing, <base>, plugins, form
 * targets); a script-src policy is rolled out separately in report-only mode.
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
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
  // Eski adresler (2026-12-22): "Charter firmaları" sayfası "Tekne Sahipleri" oldu.
  async redirects() {
    return [
      { source: "/charter-firmalari", destination: "/tekne-sahipleri", permanent: true },
      { source: "/charter-firmalari/:slug", destination: "/tekne-sahipleri/:slug", permanent: true },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  transpilePackages: ["@ahoy/ui", "@ahoy/shared"],
  images: {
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

export default nextConfig;
