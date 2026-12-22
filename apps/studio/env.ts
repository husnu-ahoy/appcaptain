/** Public ids (they are in every image address), so they have defaults here. No secrets in this app. */
export const PROJECT_ID = process.env.SANITY_STUDIO_PROJECT_ID || "glcajdcy";
export const DATASET = process.env.SANITY_STUDIO_DATASET || "production";
/** The website whose preview the "Önizle" button opens. */
export const SITE_URL = (process.env.SANITY_STUDIO_SITE_URL || "https://www.ahoyboat.com").replace(/\/$/, "");
export const API_VERSION = "2026-12-01";
