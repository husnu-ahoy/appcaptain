import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import { contentSecurityPolicy } from "../../packages/config/csp.mjs";
import { previewSiteOrigin } from "../../packages/config/preview.mjs";
import { oldPathRedirects } from "./lib/old-paths.mjs";

// Load env from the monorepo root so we keep a single .env file.
const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, "../../.env") });

/**
 * Baseline security headers (docs/deployment-security.md, SEC-18). The Content-Security-Policy
 * and the reasons behind it are in packages/config/csp.mjs.
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Content-Security-Policy",
    value: contentSecurityPolicy({
      apiUrl: process.env.NEXT_PUBLIC_API_URL,
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
      dev: process.env.NODE_ENV === "development",
      frames: [previewSiteOrigin()],
    }),
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), payment=(), usb=(), geolocation=(self)" },
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  // The captain panel must not be indexed (audit A-04; see app/robots.ts).
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    return oldPathRedirects;
  },
  outputFileTracingRoot: resolve(__dirname, "../.."),
  transpilePackages: ["@ahoy/ui", "@ahoy/shared", "@ahoy/boat-wizard"],
  env: {
    // İlan önizlemesinin açacağı site (packages/config/preview.mjs).
    NEXT_PUBLIC_WEB_URL: previewSiteOrigin(),
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY,
    NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID: process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID,
  },
};

export default nextConfig;
