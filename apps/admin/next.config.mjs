/**
 * Baseline security headers (docs/deployment-security.md, SEC-18; security
 * audit 2026-12-19, A-04). The CSP only uses directives that cannot break
 * scripts (framing, <base>, plugins, form targets). The admin panel must never
 * be indexed, so every response also carries X-Robots-Tag (see app/robots.ts).
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), payment=(), usb=(), geolocation=(self)" },
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  transpilePackages: ["@ahoy/ui", "@ahoy/shared", "@ahoy/boat-wizard"],
};

export default nextConfig;
