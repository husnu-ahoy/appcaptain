/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@ahoy/ui", "@ahoy/shared", "@ahoy/boat-wizard"],
};

export default nextConfig;
