import type { MetadataRoute } from "next";

/** The admin panel is private: nothing may be crawled or indexed (audit A-04). */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", disallow: "/" }],
  };
}
